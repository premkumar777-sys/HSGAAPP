import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Lock, LogOut } from 'lucide-react-native';

import { useAuth } from '@/auth/AuthContext';
import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Button, Card, CardBody, TextInput } from '@/components/ui';

const MIN_LENGTH = 10;

/**
 * Shown when an administrator created the account with a temporary
 * password. The user cannot reach any other screen until they choose their
 * own (enforced by the protected routes in app/_layout.tsx).
 */
export default function ChangePasswordScreen() {
  const { changePassword, signOut } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSave = async () => {
    if (isSubmitting) return;
    setErrorMessage('');
    if (password.length < MIN_LENGTH) {
      setErrorMessage(`Use at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (password !== confirm) {
      setErrorMessage('The two passwords do not match.');
      return;
    }
    setIsSubmitting(true);
    try {
      // On success the session updates and the app moves to the home screen.
      await changePassword(password);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not change the password. Try again.');
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <KeyboardAvoidingView style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <Card>
            <CardBody style={styles.cardBody}>
              <View style={styles.notice}>
                <Text style={styles.noticeText}>
                  Your administrator gave you a temporary password. Choose your own password to
                  continue.
                </Text>
              </View>

              {errorMessage ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{errorMessage}</Text>
                </View>
              ) : null}

              <TextInput
                label="New Password"
                placeholder={`At least ${MIN_LENGTH} characters`}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
                value={password}
                onChangeText={setPassword}
                leadingIcon={<Lock size={18} color={Palette.slate500} />}
              />
              <TextInput
                label="Confirm New Password"
                placeholder="Type it again"
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
                value={confirm}
                onChangeText={setConfirm}
                leadingIcon={<Lock size={18} color={Palette.slate500} />}
              />

              <Button
                label="Save Password"
                onPress={handleSave}
                loading={isSubmitting}
                variant="primary"
                size="lg"
                style={styles.actionBtn}
              />
              <Button
                label="Sign Out"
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
  notice: {
    backgroundColor: Palette.navy50,
    borderWidth: 1,
    borderColor: Palette.navy100,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  noticeText: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.slate700,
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
  actionBtn: {
    marginTop: Spacing.md,
  },
});
