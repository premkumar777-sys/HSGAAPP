import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Eye, EyeOff, Lock, LogIn, Mail, Shield } from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { BrandLogo, Button, Card, CardBody, TextInput } from '@/components/ui';
import { useAuth } from '@/auth/AuthContext';
import { MEMBER_LOGIN_ENABLED } from '@/lib/memberLogin';
import { LoginMethod } from '@/services/types';

export default function LoginScreen() {
  const { signIn, signedOutReason } = useAuth();

  const [activeTab, setActiveTab] = useState<LoginMethod>(MEMBER_LOGIN_ENABLED ? 'memberId' : 'email');

  // All credential fields start empty. Never pre-fill credentials.
  const [email, setEmail] = useState('');
  const [memberId, setMemberId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showForgotHelp, setShowForgotHelp] = useState(false);

  const switchTab = (tab: LoginMethod) => {
    setActiveTab(tab);
    setErrorMessage('');
    setShowForgotHelp(false);
  };

  // Staff reset by email on the web portal (the link works in the phone's browser);
  // members have no email, so their leader resets it.
  const handleForgot = () => {
    if (activeTab === 'memberId') {
      setShowForgotHelp((shown) => !shown);
      return;
    }
    const base = process.env.EXPO_PUBLIC_PORTAL_URL || (__DEV__ ? 'http://localhost:5180' : '');
    if (!base) {
      setErrorMessage('Ask your administrator to reset your password.');
      return;
    }
    Linking.openURL(`${base.replace(/\/+$/, '')}/forgot-password`).catch(() =>
      setErrorMessage('Could not open the browser. Ask your administrator to reset your password.'),
    );
  };

  const handleSignIn = async () => {
    setErrorMessage('');
    const identifier = (activeTab === 'email' ? email : memberId).trim();

    if (!identifier || !password) {
      setErrorMessage(
        activeTab === 'email'
          ? 'Please enter both email and password.'
          : 'Please enter both Member ID and password.',
      );
      return;
    }
    if (activeTab === 'email' && !/^\S+@\S+\.\S+$/.test(identifier)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      // On success the session changes and the protected routes in
      // app/_layout.tsx move to the home (or change-password) screen.
      await signIn({ method: activeTab, identifier, password });
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Sign-in failed. Please try again.');
      setIsSubmitting(false);
    }
  };


  const tabs: { key: LoginMethod; label: string }[] = [
    { key: 'memberId', label: 'Member ID' },
    { key: 'email', label: 'Email' },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {/* Institutional Brand Header */}
          <View style={styles.brandContainer}>
            <BrandLogo size={84} variant="telangana" style={styles.brandLogo} />
            <Text style={styles.appName}>HSGA Digital Platform</Text>
            <Text style={styles.orgName}>
              Hindustan Scouts & Guides Association
            </Text>
            <Text style={styles.branchName}>Telangana State Branch</Text>
          </View>


          <Card style={styles.card}>
            <CardBody style={styles.cardBody}>
              {/* Method Switcher Tabs */}
              {MEMBER_LOGIN_ENABLED ? (
                <View style={styles.tabContainer} accessibilityRole="tablist">
                  {tabs.map((tab) => (
                    <Pressable
                      key={tab.key}
                      onPress={() => switchTab(tab.key)}
                      accessible={true}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: activeTab === tab.key }}
                      accessibilityLabel={`${tab.label} login`}
                      style={[styles.tab, activeTab === tab.key && styles.tabActive]}>
                      <Text
                        style={[styles.tabText, activeTab === tab.key && styles.tabTextActive]}
                        numberOfLines={1}>
                        {tab.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              {errorMessage ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{errorMessage}</Text>
                </View>
              ) : signedOutReason ? (
                <View style={styles.infoBox} accessibilityLiveRegion="polite">
                  <Text style={styles.infoText}>{signedOutReason}</Text>
                </View>
              ) : null}

              <View style={styles.formSection}>
                {activeTab === 'email' ? (
                  <TextInput
                    label="Email Address"
                    placeholder="name@example.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    autoCorrect={false}
                    value={email}
                    onChangeText={setEmail}
                    leadingIcon={<Mail size={18} color={Palette.slate500} />}
                  />
                ) : (
                  <TextInput
                    label="HSGA Member ID"
                    placeholder="Enter your Member ID"
                    autoCapitalize="characters"
                    autoCorrect={false}
                    value={memberId}
                    onChangeText={setMemberId}
                    leadingIcon={<Shield size={18} color={Palette.slate500} />}
                  />
                )}

                <TextInput
                  label="Password"
                  placeholder="Enter account password"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoComplete="password"
                  value={password}
                  onChangeText={setPassword}
                  leadingIcon={<Lock size={18} color={Palette.slate500} />}
                  trailingIcon={
                    <Pressable
                      onPress={() => setShowPassword(!showPassword)}
                      accessible={true}
                      accessibilityRole="button"
                      accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}>
                      {showPassword ? (
                        <EyeOff size={18} color={Palette.slate500} />
                      ) : (
                        <Eye size={18} color={Palette.slate500} />
                      )}
                    </Pressable>
                  }
                />

                <Button
                  label="Sign In"
                  onPress={handleSignIn}
                  loading={isSubmitting}
                  variant="primary"
                  size="lg"
                  leftIcon={<LogIn size={18} color={Palette.white} />}
                  style={styles.actionBtn}
                />

                <Pressable
                  onPress={handleForgot}
                  accessibilityRole="button"
                  style={styles.forgotLink}
                  hitSlop={8}>
                  <Text style={styles.forgotText}>Forgot password?</Text>
                </Pressable>
                {showForgotHelp ? (
                  <View style={styles.infoBox} accessibilityLiveRegion="polite">
                    <Text style={styles.infoText}>
                      Ask your Scout Master or Guide Captain to reset your password. They will give you a temporary
                      one, and you choose your own when you next sign in.
                    </Text>
                  </View>
                ) : null}
              </View>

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
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxxl,
    justifyContent: 'center',
  },
  brandContainer: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
    marginTop: Spacing.md,
  },
  brandLogo: {
    marginBottom: Spacing.md,
  },
  appName: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  orgName: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.slate700,
    fontWeight: Typography.fontWeights.medium,
    marginTop: 2,
    textAlign: 'center',
  },
  branchName: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.green800,
    fontWeight: Typography.fontWeights.bold,
    marginTop: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  card: {
    backgroundColor: Palette.white,
  },
  cardBody: {
    padding: Spacing.lg,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: Palette.slate100,
    borderRadius: BorderRadius.md,
    padding: 3,
    marginBottom: Spacing.lg,
  },
  tab: {
    flex: 1,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.sm,
    minHeight: 40,
  },
  tabActive: {
    backgroundColor: Palette.white,
    elevation: 1,
  },
  tabText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate600,
  },
  tabTextActive: {
    color: Palette.navy800,
    fontWeight: Typography.fontWeights.bold,
  },
  formSection: {
    marginTop: Spacing.xs,
  },
  actionBtn: {
    width: '100%',
    marginTop: Spacing.sm,
  },
  errorBox: {
    backgroundColor: Palette.dangerBg,
    borderColor: Palette.dangerBorder,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  errorText: {
    color: Palette.dangerText,
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
  },
  infoBox: {
    backgroundColor: Palette.navy50,
    borderColor: Palette.navy100,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  infoText: {
    color: Palette.slate700,
    fontSize: Typography.fontSizes.xs,
  },
  forgotLink: {
    alignSelf: 'center',
    marginTop: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  forgotText: {
    color: Palette.navy800,
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.medium,
    textDecorationLine: 'underline',
  },
});
