import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Eye, EyeOff, Info, Lock, LogIn, Mail, Shield } from 'lucide-react-native';
import { useRouter } from 'expo-router';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { BrandLogo, Button, Card, CardBody, TextInput } from '@/components/ui';
import { LoginMethod, UserRole } from '@/services/types';
import { userService } from '@/services/userService';

export default function LoginScreen() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<LoginMethod>('memberId');
  const [selectedRole, setSelectedRole] = useState<UserRole>('scout_master');

  // All credential fields start empty. Never pre-fill credentials.
  const [email, setEmail] = useState('');
  const [memberId, setMemberId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const switchTab = (tab: LoginMethod) => {
    setActiveTab(tab);
    setErrorMessage('');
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
      await userService.signInWithPassword({ method: activeTab, identifier, password });
      // Prototype only: persona switch until roles come from the server.
      await userService.switchRole(selectedRole);
      router.replace('/(tabs)');
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const roleOptions: { role: UserRole; label: string; badge: string }[] = [
    { role: 'scout_master', label: 'Scout Master', badge: 'Troop Leader' },
    { role: 'guide_captain', label: 'Guide Captain', badge: 'Company Leader' },
    { role: 'district_commissioner', label: 'District Official', badge: 'Admin Scope' },
  ];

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

          {/* Prototype notice (remove when Supabase Auth is wired in) */}
          <View style={styles.mockBanner}>
            <Info size={16} color={Palette.navy800} style={styles.mockBannerIcon} />
            <Text style={styles.mockBannerText}>
              Prototype mode: sign-in is not yet connected to the server.
            </Text>
          </View>

          <Card style={styles.card}>
            <CardBody style={styles.cardBody}>
              {/* Prototype persona switcher (until roles come from the server) */}
              <Text style={styles.sectionLabel}>Select Operational Role</Text>
              <View style={styles.roleGrid}>
                {roleOptions.map((item) => (
                  <Pressable
                    key={item.role}
                    onPress={() => setSelectedRole(item.role)}
                    accessible={true}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: selectedRole === item.role }}
                    accessibilityLabel={item.label}
                    style={[
                      styles.roleChip,
                      selectedRole === item.role && styles.roleChipActive,
                    ]}>
                    <Text
                      style={[
                        styles.roleChipText,
                        selectedRole === item.role && styles.roleChipTextActive,
                      ]}>
                      {item.label}
                    </Text>
                    <Text
                      style={[
                        styles.roleChipSub,
                        selectedRole === item.role && styles.roleChipSubActive,
                      ]}>
                      {item.badge}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {/* Method Switcher Tabs */}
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

              {errorMessage ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{errorMessage}</Text>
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
              </View>

              <View style={styles.evaluatorNotice}>
                <Text style={styles.evaluatorTitle}>Prototype Persona:</Text>
                <Text style={styles.evaluatorBody}>
                  Signing in as: <Text style={styles.boldText}>
                    {roleOptions.find((r) => r.role === selectedRole)?.label}
                  </Text>
                </Text>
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
  mockBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.navy50,
    borderWidth: 1,
    borderColor: Palette.navy100,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  mockBannerIcon: {
    marginRight: Spacing.sm,
  },
  mockBannerText: {
    flex: 1,
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate700,
    lineHeight: 16,
  },
  card: {
    backgroundColor: Palette.white,
  },
  cardBody: {
    padding: Spacing.lg,
  },
  sectionLabel: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate600,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
  },
  roleGrid: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginBottom: Spacing.lg,
  },
  roleChip: {
    flex: 1,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.xs,
    borderRadius: BorderRadius.md,
    borderWidth: 1.5,
    borderColor: Palette.slate200,
    backgroundColor: Palette.slate50,
    alignItems: 'center',
    minHeight: TouchTarget.minHeight,
    justifyContent: 'center',
  },
  roleChipActive: {
    borderColor: Palette.navy800,
    backgroundColor: Palette.navy50,
  },
  roleChipText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate700,
    textAlign: 'center',
  },
  roleChipTextActive: {
    color: Palette.navy800,
  },
  roleChipSub: {
    fontSize: 10,
    color: Palette.slate500,
    marginTop: 2,
    textAlign: 'center',
  },
  roleChipSubActive: {
    color: Palette.navy700,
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
  boldText: {
    fontWeight: Typography.fontWeights.bold,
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
  evaluatorNotice: {
    marginTop: Spacing.xl,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Palette.slate100,
  },
  evaluatorTitle: {
    fontSize: 11,
    color: Palette.slate500,
    fontWeight: Typography.fontWeights.semibold,
    textTransform: 'uppercase',
  },
  evaluatorBody: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate700,
    marginTop: 2,
  },
});
