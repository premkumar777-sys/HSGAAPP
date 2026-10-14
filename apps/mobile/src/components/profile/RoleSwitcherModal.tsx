import React, { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Check,
  Shield,
  ShieldAlert,
  UserCheck,
  Users,
  X,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Button } from '@/components/ui';
import { UserRole } from '@/services/types';

interface RoleSwitcherModalProps {
  visible: boolean;
  currentRole: UserRole;
  onSelectRole: (role: UserRole) => Promise<void>;
  onClose: () => void;
}

interface RoleOption {
  role: UserRole;
  title: string;
  badge: string;
  description: string;
  institution: string;
}

const ROLE_OPTIONS: RoleOption[] = [
  {
    role: 'scout_master',
    title: 'Scout Master (HWB)',
    badge: 'Troop Leader',
    description: 'Unit-level authority for Scout troop parades, syllabus, and proficiency badge testing.',
    institution: '14th East Hyderabad Scout Troop (Amberpet)',
  },
  {
    role: 'guide_captain',
    title: 'Guide Captain',
    badge: 'Company Leader',
    description: 'Unit-level authority for Guide company meetings, badge tests, and patrol management.',
    institution: '22nd Secunderabad Guide Company (Marredpally)',
  },
  {
    role: 'district_commissioner',
    title: 'District Commissioner',
    badge: 'District Official',
    description: 'District administrative oversight, circular endorsements, and camp contingent quotas.',
    institution: 'Hyderabad District Headquarters Branch',
  },
];

export const RoleSwitcherModal: React.FC<RoleSwitcherModalProps> = ({
  visible,
  currentRole,
  onSelectRole,
  onClose,
}) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>(currentRole);
  const [switching, setSwitching] = useState(false);

  const handleConfirm = async () => {
    if (selectedRole === currentRole) {
      onClose();
      return;
    }

    setSwitching(true);
    try {
      await onSelectRole(selectedRole);
      onClose();
      Alert.alert(
        'Role Switched',
        `Switched operational scope to ${
          ROLE_OPTIONS.find((r) => r.role === selectedRole)?.title
        }. Dashboard, attendance roster, and warrant credentials have been reloaded.`,
        [{ text: 'OK', style: 'default' }]
      );
    } catch {
      Alert.alert('Error', 'Failed to switch role. Please retry.');
    } finally {
      setSwitching(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <UserCheck size={18} color={Palette.navy800} />
              <Text style={styles.headerTitle}>Switch Operational Role</Text>
            </View>

            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Close role switcher"
              style={styles.closeBtn}
            >
              <X size={18} color={Palette.slate700} />
            </Pressable>
          </View>

          {/* Role List */}
          <ScrollView style={styles.scrollArea}>
            <Text style={styles.sectionNotice}>
              Select an operational role persona to preview role-differentiated interfaces:
            </Text>

            {ROLE_OPTIONS.map((opt) => {
              const isSelected = opt.role === selectedRole;
              const isCurrent = opt.role === currentRole;

              return (
                <Pressable
                  key={opt.role}
                  style={[
                    styles.roleCard,
                    isSelected && styles.roleCardSelected,
                  ]}
                  onPress={() => setSelectedRole(opt.role)}
                  accessible={true}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${opt.title}, ${opt.badge}`}
                >
                  <View style={styles.roleCardTop}>
                    <View style={styles.roleCardLeft}>
                      <Text
                        style={[
                          styles.roleTitle,
                          isSelected && styles.roleTitleSelected,
                        ]}
                      >
                        {opt.title}
                      </Text>
                      <View style={styles.badgePill}>
                        <Text style={styles.badgePillText}>{opt.badge}</Text>
                      </View>
                    </View>

                    {isSelected ? (
                      <View style={styles.checkBadge}>
                        <Check size={14} color={Palette.white} />
                      </View>
                    ) : null}
                  </View>

                  <Text style={styles.institutionText}>{opt.institution}</Text>
                  <Text style={styles.descriptionText}>{opt.description}</Text>

                  {isCurrent ? (
                    <View style={styles.currentActivePill}>
                      <Text style={styles.currentActiveText}>
                        Currently Active Session
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}

            {/* Prototype Security Disclaimer */}
            <View style={styles.securityNotice}>
              <ShieldAlert size={14} color={Palette.amber700} style={styles.secIcon} />
              <Text style={styles.securityNoticeText}>
                Production Authorization Policy: In a production deployment, leader permissions are cryptographically verified through authenticated OTP sessions issued by State Headquarters. Selecting a role here simulates UI behaviors only.
              </Text>
            </View>
          </ScrollView>

          {/* Footer Action Buttons */}
          <View style={styles.footer}>
            <Button
              label="Cancel"
              onPress={onClose}
              variant="outline"
              size="sm"
            />
            <Button
              label="Apply Role"
              onPress={handleConfirm}
              variant="primary"
              size="sm"
              loading={switching}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(9, 24, 36, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  modalContainer: {
    backgroundColor: Palette.white,
    borderRadius: BorderRadius.xl,
    width: '100%',
    maxHeight: '85%',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate200,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  headerTitle: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  closeBtn: {
    padding: Spacing.xs,
    minHeight: TouchTarget.minHeight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollArea: {
    padding: Spacing.md,
  },
  sectionNotice: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    marginBottom: Spacing.md,
    lineHeight: Typography.lineHeights.sm,
  },
  roleCard: {
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    backgroundColor: Palette.slate50,
    borderWidth: 1.5,
    borderColor: Palette.slate200,
    marginBottom: Spacing.sm,
    minHeight: TouchTarget.minHeight,
  },
  roleCardSelected: {
    backgroundColor: Palette.navy50,
    borderColor: Palette.navy800,
  },
  roleCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  roleCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    flexWrap: 'wrap',
    flex: 1,
  },
  roleTitle: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  roleTitleSelected: {
    color: Palette.navy900,
  },
  badgePill: {
    backgroundColor: Palette.slate200,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: BorderRadius.full,
  },
  badgePillText: {
    fontSize: 9,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate700,
  },
  checkBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Palette.navy800,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: Spacing.xs,
  },
  institutionText: {
    fontSize: 11,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.green800,
    marginBottom: 2,
  },
  descriptionText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    lineHeight: 15,
  },
  currentActivePill: {
    alignSelf: 'flex-start',
    backgroundColor: Palette.green50,
    borderWidth: 1,
    borderColor: Palette.green100,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.xs,
    marginTop: 6,
  },
  currentActiveText: {
    fontSize: 9,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.green800,
  },
  securityNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Palette.amber50,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    marginTop: Spacing.xs,
    borderWidth: 1,
    borderColor: Palette.amber100,
  },
  secIcon: {
    marginRight: Spacing.xs,
    marginTop: 2,
  },
  securityNoticeText: {
    flex: 1,
    fontSize: 10,
    color: Palette.amber700,
    lineHeight: 14,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Palette.slate50,
    borderTopWidth: 1,
    borderTopColor: Palette.slate200,
  },
});
