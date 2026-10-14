import React from 'react';
import {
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
  User,
  Users,
  X,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';

interface IdentityOption {
  id: string;
  name: string;
  role: string;
  memberId: string;
}

interface IdentitySelectorModalProps {
  visible: boolean;
  options: IdentityOption[];
  selectedMemberId: string;
  onSelect: (memberId: string) => void;
  onClose: () => void;
}

export const IdentitySelectorModal: React.FC<IdentitySelectorModalProps> = ({
  visible,
  options,
  selectedMemberId,
  onSelect,
  onClose,
}) => {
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
              <Users size={18} color={Palette.navy800} />
              <Text style={styles.headerTitle}>Select Member Credential</Text>
            </View>

            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Close member selector"
              style={styles.closeBtn}
            >
              <X size={18} color={Palette.slate700} />
            </Pressable>
          </View>

          {/* List of Identities */}
          <ScrollView style={styles.scrollArea}>
            <Text style={styles.sectionNotice}>
              Select a member to view their Digital Identity Card or their specific certificate records:
            </Text>

            {options.map((opt) => {
              const isSelected = opt.memberId === selectedMemberId;
              return (
                <Pressable
                  key={opt.id}
                  style={[styles.optionCard, isSelected && styles.optionCardSelected]}
                  onPress={() => {
                    onSelect(opt.memberId);
                    onClose();
                  }}
                  accessible={true}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${opt.name}`}
                >
                  <View style={styles.optionAvatar}>
                    <User size={18} color={isSelected ? Palette.white : Palette.navy800} />
                  </View>

                  <View style={styles.optionTextWrap}>
                    <Text style={[styles.optionName, isSelected && styles.optionNameSelected]}>
                      {opt.name}
                    </Text>
                    <Text style={styles.optionRole}>{opt.role}</Text>
                    <Text style={styles.optionMemberId}>ID: {opt.memberId}</Text>
                  </View>

                  {isSelected ? (
                    <View style={styles.checkBadge}>
                      <Check size={14} color={Palette.white} />
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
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
    maxHeight: '80%',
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
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.slate50,
    borderWidth: 1,
    borderColor: Palette.slate200,
    marginBottom: Spacing.sm,
    minHeight: TouchTarget.minHeight,
  },
  optionCardSelected: {
    backgroundColor: Palette.navy50,
    borderColor: Palette.navy800,
  },
  optionAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.slate200,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  optionTextWrap: {
    flex: 1,
  },
  optionName: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  optionNameSelected: {
    color: Palette.navy900,
  },
  optionRole: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    marginTop: 1,
  },
  optionMemberId: {
    fontSize: 10,
    color: Palette.slate500,
    marginTop: 2,
    fontFamily: 'System',
  },
  checkBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Palette.navy800,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: Spacing.sm,
  },
});
