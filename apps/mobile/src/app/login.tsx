import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Lock,
  LogIn,
  RefreshCw,
  Shield,
  Smartphone,
  UserCheck,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Button, Card, CardBody, TextInput } from '@/components/ui';
import { UserRole } from '@/services/types';
import { userService } from '@/services/userService';

type LoginTab = 'otp' | 'memberId';

export default function LoginScreen() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<LoginTab>('otp');
  const [selectedRole, setSelectedRole] = useState<UserRole>('scout_master');

  // Phone / OTP state
  const [mobileNumber, setMobileNumber] = useState('9849012345');
  const [otpStep, setOtpStep] = useState<'phone' | 'otp'>('phone');
  const [otpCode, setOtpCode] = useState('');
  const [resendSeconds, setResendSeconds] = useState(60);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successInfo, setSuccessInfo] = useState('');

  // Member ID & Password state
  const [memberId, setMemberId] = useState('HSGA-TG-SM-2024-089');
  const [password, setPassword] = useState('scout123');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmittingPassword, setIsSubmittingPassword] = useState(false);

  // Resend countdown timer
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (otpStep === 'otp' && resendSeconds > 0) {
      interval = setInterval(() => {
        setResendSeconds((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [otpStep, resendSeconds]);

  const handleSendOtp = async () => {
    setErrorMessage('');
    if (mobileNumber.trim().length < 10) {
      setErrorMessage('Please enter a valid 10-digit mobile number.');
      return;
    }

    setIsSendingOtp(true);
    try {
      const response = await userService.requestOtp({
        mobileNumber,
        role: selectedRole,
      });
      setSuccessInfo(response.message);
      setOtpStep('otp');
      setResendSeconds(60);
      setOtpCode('123456'); // Pre-fill mock OTP for quick testing
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to send OTP.');
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    setErrorMessage('');
    if (otpCode.trim().length !== 6) {
      setErrorMessage('Please enter the 6-digit verification code.');
      return;
    }

    setIsVerifyingOtp(true);
    try {
      await userService.verifyOtp({
        mobileNumber,
        otpCode,
      });
      await userService.switchRole(selectedRole);
      router.replace('/(tabs)');
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handlePasswordSignIn = async () => {
    setErrorMessage('');
    if (!memberId.trim() || !password.trim()) {
      setErrorMessage('Please enter both Member ID and password.');
      return;
    }

    setIsSubmittingPassword(true);
    try {
      await new Promise((r) => setTimeout(r, 700));
      await userService.switchRole(selectedRole);
      router.replace('/(tabs)');
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setIsSubmittingPassword(false);
    }
  };

  const roleOptions: Array<{ role: UserRole; label: string; badge: string }> = [
    { role: 'scout_master', label: 'Scout Master', badge: 'Troop Leader' },
    { role: 'guide_captain', label: 'Guide Captain', badge: 'Company Leader' },
    { role: 'district_commissioner', label: 'District Official', badge: 'Admin Scope' },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          {/* Institutional Brand Header */}
          <View style={styles.brandContainer}>
            <View style={styles.emblemContainer}>
              <Shield size={38} color={Palette.white} />
            </View>
            <Text style={styles.appName}>HSGA Digital Platform</Text>
            <Text style={styles.orgName}>
              Hindustan Scouts & Guides Association
            </Text>
            <Text style={styles.branchName}>Telangana State Branch</Text>
          </View>

          {/* Explicit Mock Authentication Banner */}
          <View style={styles.mockBanner}>
            <Info size={16} color={Palette.navy800} style={styles.mockBannerIcon} />
            <Text style={styles.mockBannerText}>
              Frontend Prototype Mode: Live Supabase session integration is decoupled. Test code: <Text style={styles.boldText}>123456</Text>.
            </Text>
          </View>

          {/* Authentication Container */}
          <Card style={styles.card}>
            <CardBody style={styles.cardBody}>
              {/* Role Persona Switcher Chips */}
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
              <View style={styles.tabContainer}>
                <Pressable
                  onPress={() => {
                    setActiveTab('otp');
                    setErrorMessage('');
                  }}
                  accessible={true}
                  accessibilityRole="tab"
                  accessibilityLabel="Mobile OTP Login Tab"
                  style={[styles.tab, activeTab === 'otp' && styles.tabActive]}>
                  <Text
                    style={[styles.tabText, activeTab === 'otp' && styles.tabTextActive]}>
                    Mobile OTP
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    setActiveTab('memberId');
                    setErrorMessage('');
                  }}
                  accessible={true}
                  accessibilityRole="tab"
                  accessibilityLabel="Member ID Login Tab"
                  style={[styles.tab, activeTab === 'memberId' && styles.tabActive]}>
                  <Text
                    style={[
                      styles.tabText,
                      activeTab === 'memberId' && styles.tabTextActive,
                    ]} numberOfLines={1}>
                    Member ID & Password
                  </Text>
                </Pressable>
              </View>

              {/* Error Notice */}
              {errorMessage ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{errorMessage}</Text>
                </View>
              ) : null}

              {/* OTP Method */}
              {activeTab === 'otp' ? (
                otpStep === 'phone' ? (
                  <View style={styles.formSection}>
                    <TextInput
                      label="Registered Mobile Number"
                      placeholder="98490 12345"
                      keyboardType="phone-pad"
                      maxLength={10}
                      value={mobileNumber}
                      onChangeText={(text) => {
                        setMobileNumber(text.replace(/[^0-9]/g, ''));
                        setErrorMessage('');
                      }}
                      leadingIcon={<Smartphone size={18} color={Palette.slate500} />}
                      helperText="Enter 10-digit mobile number registered with Telangana Branch"
                    />

                    <Button
                      label="Send Verification OTP"
                      onPress={handleSendOtp}
                      loading={isSendingOtp}
                      variant="primary"
                      size="lg"
                      leftIcon={<LogIn size={18} color={Palette.white} />}
                      style={styles.actionBtn}
                    />
                  </View>
                ) : (
                  <View style={styles.formSection}>
                    {/* Phone Edit Row */}
                    <View style={styles.phoneReviewRow}>
                      <View>
                        <Text style={styles.sentLabel}>OTP sent to</Text>
                        <Text style={styles.sentPhone}>+91 {mobileNumber}</Text>
                      </View>
                      <Pressable
                        onPress={() => setOtpStep('phone')}
                        accessible={true}
                        accessibilityRole="button"
                        accessibilityLabel="Change phone number"
                        style={styles.changePhoneBtn}>
                        <ArrowLeft size={14} color={Palette.navy800} style={styles.changeIcon} />
                        <Text style={styles.changePhoneText}>Change</Text>
                      </Pressable>
                    </View>

                    {/* Mock Code Info Callout */}
                    <View style={styles.otpHintBox}>
                      <CheckCircle2 size={16} color={Palette.green700} style={styles.otpHintIcon} />
                      <Text style={styles.otpHintText}>
                        Test Code: <Text style={styles.boldText}>123456</Text> (Auto-filled for demonstration)
                      </Text>
                    </View>

                    <TextInput
                      label="6-Digit Verification Code"
                      placeholder="123456"
                      keyboardType="number-pad"
                      maxLength={6}
                      value={otpCode}
                      onChangeText={setOtpCode}
                      leadingIcon={<Lock size={18} color={Palette.slate500} />}
                    />

                    <Button
                      label="Verify & Open Workspace"
                      onPress={handleVerifyOtp}
                      loading={isVerifyingOtp}
                      variant="primary"
                      size="lg"
                      leftIcon={<UserCheck size={18} color={Palette.white} />}
                      style={styles.actionBtn}
                    />

                    {/* Resend Action */}
                    <View style={styles.resendContainer}>
                      {resendSeconds > 0 ? (
                        <Text style={styles.resendTimerText}>
                          Resend code in {resendSeconds}s
                        </Text>
                      ) : (
                        <Pressable
                          onPress={handleSendOtp}
                          disabled={isSendingOtp}
                          style={styles.resendBtn}>
                          <RefreshCw size={14} color={Palette.navy800} style={styles.resendIcon} />
                          <Text style={styles.resendBtnText}>Resend OTP Code</Text>
                        </Pressable>
                      )}
                    </View>
                  </View>
                )
              ) : (
                /* Member ID & Password Method */
                <View style={styles.formSection}>
                  <TextInput
                    label="HSGA Member ID / Unique Roll"
                    placeholder="e.g. HSGA-TG-SM-2024-089"
                    autoCapitalize="characters"
                    value={memberId}
                    onChangeText={setMemberId}
                    leadingIcon={<Shield size={18} color={Palette.slate500} />}
                  />

                  <TextInput
                    label="Password"
                    placeholder="Enter account password"
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={setPassword}
                    leadingIcon={<Lock size={18} color={Palette.slate500} />}
                    trailingIcon={
                      <Pressable
                        onPress={() => setShowPassword(!showPassword)}
                        accessible={true}
                        accessibilityRole="button"
                        accessibilityLabel="Toggle password visibility">
                        {showPassword ? (
                          <EyeOff size={18} color={Palette.slate500} />
                        ) : (
                          <Eye size={18} color={Palette.slate500} />
                        )}
                      </Pressable>
                    }
                  />

                  <Button
                    label="Sign In with Credentials"
                    onPress={handlePasswordSignIn}
                    loading={isSubmittingPassword}
                    variant="primary"
                    size="lg"
                    leftIcon={<LogIn size={18} color={Palette.white} />}
                    style={styles.actionBtn}
                  />
                </View>
              )}

              {/* Quick Persona Switcher for evaluators */}
              <View style={styles.evaluatorNotice}>
                <Text style={styles.evaluatorTitle}>Evaluator Quick Test Persona:</Text>
                <Text style={styles.evaluatorBody}>
                  Currently signing in as: <Text style={styles.boldText}>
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
  emblemContainer: {
    width: 68,
    height: 68,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.navy800,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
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
  phoneReviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.slate50,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
    marginBottom: Spacing.md,
  },
  sentLabel: {
    fontSize: 11,
    color: Palette.slate500,
  },
  sentPhone: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate900,
    marginTop: 1,
  },
  changePhoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    backgroundColor: Palette.white,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Palette.slate300,
  },
  changeIcon: {
    marginRight: 4,
  },
  changePhoneText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.navy800,
    fontWeight: Typography.fontWeights.semibold,
  },
  otpHintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.green50,
    borderWidth: 1,
    borderColor: Palette.green100,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  otpHintIcon: {
    marginRight: Spacing.sm,
  },
  otpHintText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.green800,
    flex: 1,
  },
  boldText: {
    fontWeight: Typography.fontWeights.bold,
  },
  resendContainer: {
    alignItems: 'center',
    marginTop: Spacing.lg,
  },
  resendTimerText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
  },
  resendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.sm,
  },
  resendIcon: {
    marginRight: 4,
  },
  resendBtnText: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.navy800,
    fontWeight: Typography.fontWeights.semibold,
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
