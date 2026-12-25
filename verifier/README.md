# Flow purchase verification

Flow (`com.pyritestudio.flow`) has free tracking, no ads and six optional paid background packs. Each is a one-time non-consumable Google Play purchase. Debug and Expo Go previews have no purchases. A private Play internal test build can omit both settings for setup only. Public releases must support sales.

## Default release on Android

Set the GitHub Actions repository variable `EXPO_PUBLIC_PLAY_LICENSE_KEY` to Flow’s app-specific public RSA licensing key from Play Console. Leave `EXPO_PUBLIC_VERIFIER_URL` unset. Configure all six [products](../docs/LISTING.md#one-time-products) in Play Console and run the [purchase checks](../docs/PLAY.md). No Flow server, Cloud Run or Pub/Sub setup is needed.

Flow checks receipt signatures on the Android device, acknowledges completed purchases with Play and restores from the same account’s Play inventory. If payment completes while Flow is closed, the buyer must return online promptly so Flow can acknowledge it and unlock the pack.

## Optional server mode and privacy

Use exactly one setting per sales build. To opt into the Node.js 22+ verifier below, set only `EXPO_PUBLIC_VERIFIER_URL` and omit the licensing key. If the server is unreachable, retry verification online. Never fall back to local verification. Both configuration values are public. Keep private credentials on the server.

Before distributing this mode, replace the on-device verification and deletion wording in the [public policy](../docs/privacy.html) and [in-app privacy text](../src/domain/info.ts). Update the [Data safety review](../docs/PLAY.md) for the deployed services.

- Explain automatic health checks on open or resume even for non-buyers, plus HTTPS transfers of pack IDs and purchase tokens for verification after checkout, on return and during restore.
- Identify the hosting provider and describe request metadata such as IP addresses and timestamps. Document actual log retention and deletion practices.
- Explain Play notifications while Flow is closed, queued order details and tokens, retries and the configured Pub/Sub retention period. Clearing local data leaves remote records intact.

Use one public Cloud Run service for the app and a separate private service from the same source for Google Play real-time developer notifications (RTDN). The private service can acknowledge completed purchases while the app is closed. Pub/Sub holds deliveries that need another attempt.

## Prerequisites

- For `com.pyritestudio.flow`, activate all six [catalog products](../docs/LISTING.md#one-time-products) in Play Console. Check the verifier’s allowed product IDs against `products/one-time-products.txt` from `npm run listing`. Give each product one permanent Buy option with regional prices. Use the USD price sheet for manual setup only. Google Play alone supplies checkout prices. Disable rentals, preorders and multi-quantity. Expose one eligible Buy option per SKU so checkout can use its displayed price and offer token.
- Enable Cloud Run, Cloud Build, Artifact Registry and the Google Play Android Developer API in a billing-enabled project. The deployer needs source deployment permissions and access to the runtime identity.
- Invite a dedicated Cloud Run runtime service account to Play Console for Flow only. Grant access to view financial data and orders and to manage orders and subscriptions for lookup and acknowledgement. Use attached Application Default Credentials. Keep keys and receipts out of source, app configuration and logs.

## Safe local checks

Run in `verifier/` with dependencies present. A fresh checkout needs `npm ci` here first.

```sh
node --test *.test.js
```

The tests use loopback HTTP, synthetic purchases, locally generated signing keys and the installed Google authentication library with a fake certificate transport. They cover OIDC rejection, subscription and topic mismatches, duplicate deliveries, delayed payment, failed lookups, ambiguous acknowledgements, restores and both refund modes. No cloud credentials or live API calls are needed. `server.js` is the live entry point.

## Public Cloud Run service

The remaining cloud commands are for an authorized administrator during deployment. Run them from the repository root with `PROJECT_ID`, `REGION` and `RUNTIME_SA` (public runtime service account email) set. Keep all four `RTDN_*` variables unset on the public service. Its `POST /rtdn` route then returns 404.

```sh
gcloud run deploy flow-play-verifier --source verifier \
  --project "$PROJECT_ID" --region "$REGION" --service-account "$RUNTIME_SA" \
  --allow-unauthenticated --min-instances 0 --max-instances 3 --timeout 30s
```

Set `EXPO_PUBLIC_VERIFIER_URL` to the returned HTTPS origin without paths or queries. `GET /health` returns `{"app":"com.pyritestudio.flow"}` and tests reachability only.

## Mobile API and limits

`POST /verify` accepts only `productId` and `purchaseToken` in JSON up to 8 KiB. The verifier checks the package and SKU through Products V2, acknowledges eligible purchases without consuming them and returns the product ID with `owned`, `pending` or `revoked`. Ambiguous acknowledgements get one fresh lookup. Retry a 503 on foreground or restore.

Google supports [refunding an order while retaining access](https://developers.google.com/android-publisher/api-ref/rest/v3/orders/refund). A [refundable quantity](https://developers.google.com/android-publisher/api-ref/rest/v3/purchases.productsv2#ProductOfferDetails) of zero alone leaves an eligible `PURCHASED` unit restorable. A `CANCELLED` or consumed item is revoked. A `PENDING` payment never triggers a Play acknowledgement.

The public endpoint treats tokens as bearer proof. There is no account binding or replay protection across devices. Monitor quotas, costs and errors. Consider ingress rate limits. Avoid logging bodies and outbound URLs. Cloud Run may retain request metadata.

The app stores verified pack IDs for offline use and, if Play omits a pack, the time it first went missing. It stores no tokens in this cache. An explicit revocation takes effect on verification. To allow for a [stale Play cache](https://developer.android.com/google/play/billing/errors), absence alone removes access only after a second healthy inventory check at least 24 hours later. A verified purchase resets that wait. Prices govern checkout separately, so a missing price cannot block a restore. A Play account change on a shared device can leave a previously verified scene available during this grace period or while offline.

## Private RTDN setup

### 1. Create dedicated identities and a topic

Use the same project for the topic, subscription, push account and private Cloud Run service. The administrator needs permission to create these resources, set their IAM policies and act as the runtime and push accounts. Enable the Pub/Sub API. For a new installation, use the following names.

```sh
gcloud services enable pubsub.googleapis.com --project="$PROJECT_ID"
PROJECT_NUMBER=$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')
AGENT="service-${PROJECT_NUMBER}@gcp-sa-pubsub.iam.gserviceaccount.com"
WORKER_SA="flow-rtdn-worker@${PROJECT_ID}.iam.gserviceaccount.com"
PUSH_SA="flow-rtdn-push@${PROJECT_ID}.iam.gserviceaccount.com"
TOPIC="projects/${PROJECT_ID}/topics/flow-play-orders"
SUB="projects/${PROJECT_ID}/subscriptions/flow-play-push"

gcloud iam service-accounts create flow-rtdn-worker --project="$PROJECT_ID"
gcloud iam service-accounts create flow-rtdn-push --project="$PROJECT_ID"
gcloud pubsub topics create "$TOPIC" --project="$PROJECT_ID"
```

Invite `WORKER_SA` to Play Console with the same Flow-only access as the public runtime. Keep `PUSH_SA` dedicated to invoking this worker. Restrict who can impersonate it, create subscriptions using it, or publish to the topic. The [OIDC token authenticates the caller](https://docs.cloud.google.com/pubsub/docs/authenticate-push-subscriptions) and does not sign the message body.

If the Pub/Sub service agent does not yet exist, [generate it](https://docs.cloud.google.com/sdk/gcloud/reference/workload-identity/service-agents/generate) with `gcloud workload-identity service-agents generate --service=pubsub.googleapis.com --project="$PROJECT_NUMBER"`. Give it permission to [mint OIDC tokens](https://docs.cloud.google.com/iam/docs/service-account-permissions) for the push account.

```sh
gcloud iam service-accounts add-iam-policy-binding "$PUSH_SA" --project="$PROJECT_ID" \
  --member="serviceAccount:$AGENT" --role=roles/iam.serviceAccountOpenIdTokenCreator
```

### 2. Deploy a private receiver and pin its identity

Use [internal ingress and the default Cloud Run URL](https://docs.cloud.google.com/run/docs/securing/ingress). Deploy once to obtain that URL. The [OIDC audience](https://docs.cloud.google.com/run/docs/authenticating/service-to-service) is the exact HTTPS service origin without a trailing slash. Only the delivery URL adds `/rtdn`.

```sh
gcloud run deploy flow-play-rtdn --source verifier \
  --project="$PROJECT_ID" --region="$REGION" --service-account="$WORKER_SA" \
  --ingress=internal --invoker-iam-check --no-allow-unauthenticated \
  --min-instances=0 --max-instances=3 --timeout=60s
AUDIENCE=$(gcloud run services describe flow-play-rtdn \
  --project="$PROJECT_ID" --region="$REGION" --format='value(status.url)')

gcloud run services update flow-play-rtdn --project="$PROJECT_ID" --region="$REGION" \
  --update-env-vars="RTDN_PUSH_SERVICE_ACCOUNT=$PUSH_SA,RTDN_AUDIENCE=$AUDIENCE,RTDN_TOPIC=$TOPIC,RTDN_SUBSCRIPTION=$SUB"
gcloud run services add-iam-policy-binding flow-play-rtdn \
  --project="$PROJECT_ID" --region="$REGION" \
  --member="serviceAccount:$PUSH_SA" --role=roles/run.invoker
```

Check the worker's effective invocation permissions, including inherited grants. Remove broad public grants. An incomplete or invalid configuration fails startup. Use a standard project ID, a user-managed service account and topic/subscription IDs of 3–255 characters starting with a letter and containing only letters, digits, dots, underscores and hyphens.

### 3. Configure durable delivery

Create a [wrapped push subscription](https://docs.cloud.google.com/sdk/gcloud/reference/pubsub/subscriptions/create) with an explicit audience. Leave message filtering, unwrapping and dead-letter forwarding off for this setup. Give the worker [subscription read access](https://docs.cloud.google.com/pubsub/docs/access-control) on this subscription only.

```sh
gcloud pubsub subscriptions create "$SUB" --project="$PROJECT_ID" --topic="$TOPIC" \
  --push-endpoint="$AUDIENCE/rtdn" --push-auth-service-account="$PUSH_SA" \
  --push-auth-token-audience="$AUDIENCE" --ack-deadline=90 \
  --min-retry-delay=10s --max-retry-delay=300s \
  --message-retention-duration=7d --expiration-period=never
gcloud pubsub subscriptions add-iam-policy-binding "$SUB" --project="$PROJECT_ID" \
  --member="serviceAccount:$WORKER_SA" --role=roles/pubsub.viewer
gcloud pubsub topics add-iam-policy-binding "$TOPIC" --project="$PROJECT_ID" \
  --member=serviceAccount:google-play-developer-notifications@system.gserviceaccount.com \
  --role=roles/pubsub.publisher
```

### 4. Connect Play Console

Open **Monetize with Play → Monetization setup** for Flow. [Enable RTDN](https://developer.android.com/google/play/billing/getting-ready), select **Subscriptions, voided purchases, and all one-time products**, and paste the full value of `TOPIC` as the default topic. Send a test notification, confirm the private receiver returns 204 and save. A test notification exercises transport and authentication only. Leave separate license-test routing off unless a second topic has its own subscription and configured receiver.

## Push behavior and operational limits

`POST /rtdn` accepts wrapped JSON up to 16 KiB. The worker verifies the Google signature, issuer, expiry, exact audience, verified email and configured push account before processing the notification. A [wrapped delivery](https://docs.cloud.google.com/pubsub/docs/push) identifies its subscription but omits the topic. After matching the envelope, the worker [reads that subscription](https://docs.cloud.google.com/pubsub/docs/reference/rest/v1/projects.subscriptions/get) on each valid delivery to check the actual topic, endpoint, OIDC account, audience and wrapping. Budget one Pub/Sub read per delivery plus Play API calls. Allow outbound access to Google's signing certificates, Pub/Sub and Android Publisher.

For [one-time purchases and rewards](https://developer.android.com/google/play/billing/rtdn-reference), the worker uses the same package, SKU, token, eligibility and [Play acknowledgement checks](https://developer.android.com/google/play/billing/lifecycle/one-time) as the public verifier. The notification alone cannot grant a pack. Play retains the non-consumable ownership record. Flow reads it on the next verification. The receiver stores no buyer or order ledger, does no revenue reporting and cannot update a disconnected device.

| HTTP response to Pub/Sub | Meaning |
| --- | --- |
| 204 | Play acknowledgement succeeded, the pack was already acknowledged, or Play returned a terminal result such as cancellation, consumption, ineligible product or HTTP 410. Test, cancellation, voided, unrelated and unsupported events also finish without calling Play. |
| 503 | Retry when a token lookup returns 404, payment is pending, an upstream call fails or Play's response is inconclusive. A failed acknowledgement gets one fresh lookup before requesting redelivery. |
| 401 or 403 | Check OIDC verification, signing certificate access, IAM and the subscription's identity, endpoint and topic. |
| 400, 413 or 415 | Check the message format, size, wrapping and content type. Only the configured route accepts pushes. |

Pub/Sub [redelivers after unsuccessful responses and timeouts](https://docs.cloud.google.com/pubsub/docs/push). The [backoff](https://docs.cloud.google.com/pubsub/docs/subscription-retry-policy) is best effort. Overlapping requests for the same SKU and token share one in-flight operation within an instance. Other deliveries check Play again, including after restarts. Multiple instances can race. A lost or conflicting acknowledgement is resolved by rereading Play before another attempt.

- [Monitor push failures, backlog and oldest unacknowledged message age](https://docs.cloud.google.com/pubsub/docs/monitoring). Alert on sustained non-2xx responses or a growing backlog within minutes. A malformed message can repeat until retention expires. Repair routing or permissions without deleting the subscription and verify the backlog drains.
- [Retention](https://docs.cloud.google.com/pubsub/docs/subscription-properties) includes the purchase token inside the queued message for up to seven days here. Restrict access and account for this in privacy disclosures. Keep JWTs, tokens, URLs containing receipts and raw messages out of logs.
- Play's [three-day acknowledgement window](https://developer.android.com/google/play/billing/integrate#pending) starts at completed payment. Queue retention cannot extend it. Messages never published to the configured subscription cannot be recovered from the queue. The app's restore path remains important.

## Live QA before launch

For a separately authorized integration check, use a Play-installed Android internal-test version and a [license tester with test payment methods](https://developer.android.com/google/play/billing/test). Expo Go is preview only. Unacknowledged test purchases can be refunded after three minutes.

1. For each of the six packs, compare the displayed regional price with checkout. Test cancellation, access to every scene in the purchased pack and repeated restore. Verify acknowledgement in Play. Confirm the Products V2 line, offer quantities and consumption state using test orders without recording tokens.
2. Test delayed approval and decline. Close the app while pending. Verify the worker acknowledges only completed payment before reopening the app. Confirm approval restores and decline stays locked.
3. Restart offline, then restore on another device with the same Play account. Confirm backups cannot transfer ownership.
4. Compare a refund keeping access with a separate refund that revokes access. Restore online after Play updates. Confirm retained access for the first order and fallback to Meadow and repurchase for the second.
