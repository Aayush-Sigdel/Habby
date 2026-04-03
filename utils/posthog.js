import PostHog from 'posthog-react-native'

const POSTHOG_API_KEY = process.env.EXPO_PUBLIC_POSTHOG_API_KEY;
const POSTHOG_HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://app.posthog.com';

let posthog = null;

if (POSTHOG_API_KEY && !POSTHOG_API_KEY.includes('your_')) {
  posthog = new PostHog(POSTHOG_API_KEY, {
    host: POSTHOG_HOST,
  });
}

export const trackEvent = (event, properties = {}) => {
  if (posthog) {
    posthog.capture(event, properties);
  }
};

export const identifyUser = (userId, properties = {}) => {
  if (posthog) {
    posthog.identify(userId, properties);
  }
};

export default posthog;
