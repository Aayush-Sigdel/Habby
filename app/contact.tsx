import { Alert, Linking } from 'react-native';
import { Mail } from '@/components/icons';
import { Button, Header, Label, Screen } from '@/components/ui';
export default function Contact() {
  const email = process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim();
  return (
    <Screen top={<Header goBack title="Contact" />}>
      <Label weight="black" size={24}>
        How can we help?
      </Label>
      <Label weight="text">
        For support, describe what happened and include your Android version. Leave out private
        entries, backups and payment details.
      </Label>
      {email && /^[^\s@?]+@[^\s@?]+\.[^\s@?]+$/.test(email) ? (
        <Button
          label={email}
          icon={Mail}
          onPress={() =>
            Linking.openURL('mailto:' + email + '?subject=Flow%20support').catch(() =>
              Alert.alert('Email support', email),
            )
          }
        />
      ) : (
        <Label>
          Open Flow’s Google Play listing and look under App support for the developer’s contact
          details.
        </Label>
      )}
    </Screen>
  );
}
