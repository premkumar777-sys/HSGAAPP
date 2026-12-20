import React, { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyRound, LogOut, ShieldCheck } from 'lucide-react-native';

import { useAuth } from '@/auth/AuthContext';
import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Button, Card, CardBody, LoadingIndicator, TextInput } from '@/components/ui';
import type { TwoStepSetUp } from '@/services/types';

/**
 * After the password, for accounts that use two-step sign-in: enter the
 * 6-digit code from the authenticator app, or set the app up first. The
 * database refuses this account's data until the code is entered, so this
 * screen is the only way forward (protected routes in app/_layout.tsx).
 */
export default function TwoStepScreen() {
  const { twoStep, verifyTwoStep, startTwoStepSetUp, confirmTwoStepSetUp, signOut } = useAuth();
  const [setUp, setSetUp] = useState<TwoStepSetUp | null>(null);
  const [code, setCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const settingUp = twoStep === 'set_up';

  // Bumped by "Try Again" to start the set-up afresh.
  const [attempt, setAttempt] = useState(0);
  const loadSetUp = useCallback(() => {
    setErrorMessage('');
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!settingUp) return;
    let active = true;
    startTwoStepSetUp()
      .then((s) => {
        if (active) setSetUp(s);
      })
      .catch((err: unknown) => {
        if (active) setErrorMessage(err instanceof Error ? err.message : 'Could not start the set-up. Try again.');
      });
    return () => {
      active = false;
    };
  }, [settingUp, startTwoStepSetUp, attempt]);

  const openAuthenticator = async () => {
    if (!setUp) return;
    try {
      await Linking.openURL(setUp.uri);
    } catch {
      setErrorMessage(
        'No authenticator app found. Install Google Authenticator or Microsoft Authenticator from the Play Store, or type the key below into it.',
      );
    }
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setErrorMessage('');
    setIsSubmitting(true);
    try {
      // On success the session updates and the app moves to the home screen.
      if (settingUp) {
        if (!setUp) {
          setIsSubmitting(false);
          return;
        }
        await confirmTwoStepSetUp(setUp.factorId, code);
      } else {
        await verifyTwoStep(code);
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not check the code. Try again.');
      setCode('');
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <KeyboardAvoidingView style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <Card>
            <CardBody style={styles.cardBody}>
              <View style={styles.header}>
                <ShieldCheck size={22} color={Palette.navy800} />
                <Text style={styles.title}>{settingUp ? 'Set up two-step sign-in' : 'Enter your code'}</Text>
              </View>
              <Text style={styles.lead}>
                {settingUp
                  ? 'Your role needs a code from an authenticator app as well as your password. It takes about two minutes, once.'
                  : 'Open your authenticator app and enter the 6-digit code for HSGA Telangana.'}
              </Text>

              {settingUp ? (
                setUp ? (
                  <View style={styles.steps}>
                    <Text style={styles.step}>
                      1. Install Google Authenticator or Microsoft Authenticator from the Play Store (free, works
                      offline).
                    </Text>
                    <Text style={styles.step}>2. Add HSGA Telangana to it:</Text>
                    <Button
                      label="Add to authenticator app"
                      onPress={() => void openAuthenticator()}
                      variant="outline"
                      size="md"
                      leftIcon={<KeyRound size={18} color={Palette.navy800} />}
                    />
                    <Text style={styles.keyLabel}>Or type this key into the app:</Text>
                    <Text style={styles.key} selectable accessibilityLabel={`Key ${setUp.secret.split('').join(' ')}`}>
                      {setUp.secret.replace(/(.{4})/g, '$1 ').trim()}
                    </Text>
                    <Text style={styles.step}>3. Enter the 6-digit code the app shows.</Text>
                  </View>
                ) : errorMessage ? null : (
                  <LoadingIndicator message="Preparing your code..." />
                )
              ) : null}

              {errorMessage ? (
                <View style={styles.errorBox} accessibilityLiveRegion="polite">
                  <Text style={styles.errorText}>{errorMessage}</Text>
                </View>
              ) : null}

              {settingUp && !setUp && errorMessage ? (
                <Button label="Try Again" onPress={loadSetUp} variant="outline" size="md" />
              ) : (
                <>
                  <TextInput
                    label="6-digit code"
                    placeholder="123456"
                    keyboardType="number-pad"
                    autoComplete="one-time-code"
                    textContentType="oneTimeCode"
                    maxLength={7}
                    value={code}
                    onChangeText={(v) => setCode(v.replace(/[^\d ]/g, ''))}
                  />
                  <Button
                    label={settingUp ? 'Turn On and Continue' : 'Continue'}
                    onPress={handleSubmit}
                    loading={isSubmitting}
                    variant="primary"
                    size="lg"
                    style={styles.actionBtn}
                  />
                </>
              )}

              {!settingUp ? (
                <Text style={styles.help}>Lost your phone? Ask your administrator to reset your two-step sign-in.</Text>
              ) : null}

              <Button
                label="Cancel and Sign Out"
                onPress={() => void signOut()}
                variant="ghost"
                size="md"
                leftIcon={<LogOut size={18} color={Palette.navy800} />}
                style={styles.actionBtn}
              />
            </CardBody>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.slate50,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
  },
  cardBody: {
    padding: Spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  title: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  lead: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.slate700,
    marginBottom: Spacing.md,
  },
  steps: {
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  step: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.slate700,
  },
  keyLabel: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
  },
  key: {
    fontSize: Typography.fontSizes.md,
    fontFamily: 'monospace',
    color: Palette.navy800,
    backgroundColor: Palette.slate100,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
  },
  errorBox: {
    backgroundColor: Palette.dangerBg,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  errorText: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.dangerText,
  },
  help: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    marginTop: Spacing.md,
  },
  actionBtn: {
    marginTop: Spacing.md,
  },
});
