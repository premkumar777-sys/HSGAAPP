import React, { useEffect, useState } from 'react';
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
  AlertCircle,
  CheckCircle2,
  Clock,
  RefreshCw,
  Shield,
  Trash2,
  Users,
  WifiOff,
  X,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Button, LoadingIndicator, StatusBadge } from '@/components/ui';
import { OfflineRegistrationDraft, OfflineSyncStatus } from '@/services/types';
import { eventService } from '@/services/eventService';

interface OfflineDraftsModalProps {
  visible: boolean;
  onClose: () => void;
  onDraftSynced?: () => void;
}

export const OfflineDraftsModal: React.FC<OfflineDraftsModalProps> = ({
  visible,
  onClose,
  onDraftSynced,
}) => {
  const [drafts, setDrafts] = useState<OfflineRegistrationDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [discardingId, setDiscardingId] = useState<string | null>(null);

  const loadDrafts = () => {
    setLoading(true);
    eventService
      .getOfflineDrafts()
      .then((data) => {
        setDrafts(data);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  };

  // Show the loading state each time the modal opens (adjusted during render).
  const [prevVisible, setPrevVisible] = useState(false);
  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) setLoading(true);
  }

  // Fetch drafts while open; stale responses are ignored. Sync/discard
  // handlers call loadDrafts() directly.
  useEffect(() => {
    if (!visible) return;
    let active = true;
    eventService
      .getOfflineDrafts()
      .then((data) => {
        if (active) setDrafts(data);
      })
      .catch(() => {
        // Keep the current list
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [visible]);

  const handleSyncDraft = async (draftId: string) => {
    setSyncingId(draftId);
    try {
      await eventService.syncOfflineDraft(draftId);
      loadDrafts();
      if (onDraftSynced) onDraftSynced();
    } catch {
      // Refresh to display failed status
      loadDrafts();
    } finally {
      setSyncingId(null);
    }
  };

  const handleDiscardDraft = async (draftId: string) => {
    await eventService.discardOfflineDraft(draftId);
    setDiscardingId(null);
    loadDrafts();
  };

  const getSyncVariant = (status: OfflineSyncStatus) => {
    switch (status) {
      case 'synced':
        return 'success';
      case 'pending_sync':
        return 'info';
      case 'failed':
        return 'danger';
      case 'draft':
      default:
        return 'warning';
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <View style={styles.headerTitleGroup}>
              <WifiOff size={20} color={Palette.navy800} style={styles.headerIcon} />
              <View>
                <Text style={styles.modalTitle}>Offline Registration Queue</Text>
                <Text style={styles.modalSubtitle}>Local Pending Sync Store</Text>
              </View>
            </View>

            <Pressable
              onPress={onClose}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Close offline drafts"
              style={styles.closeBtn}>
              <X size={20} color={Palette.slate600} />
            </Pressable>
          </View>

          {/* Explicit Disclosure Banner */}
          <View style={styles.disclaimerBanner}>
            <Shield size={16} color={Palette.amber700} style={styles.disclaimerIcon} />
            <Text style={styles.disclaimerText}>
              Offline Draft Notice: Locally saved drafts are preserved on this mobile device for connectivity interruption recovery. A draft is NOT an accepted registration until synced and acknowledged by State HQ.
            </Text>
          </View>

          {/* Drafts List */}
          <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scrollContent}>
            {loading ? (
              <View style={styles.centeredBox}>
                <LoadingIndicator message="Loading Local Drafts..." />
              </View>
            ) : drafts.length === 0 ? (
              <View style={styles.emptyBox}>
                <WifiOff size={36} color={Palette.slate300} style={styles.emptyIcon} />
                <Text style={styles.emptyTitle}>No Pending Registration Drafts</Text>
                <Text style={styles.emptyDesc}>
                  You have no pending offline drafts. Use “Save Offline Draft” during contingent registration when operating in remote campsites without data connection.
                </Text>
              </View>
            ) : (
              drafts.map((draft) => {
                const isSyncing = syncingId === draft.id;
                const isDiscardConfirming = discardingId === draft.id;

                return (
                  <View key={draft.id} style={styles.draftCard}>
                    <View style={styles.draftHeaderRow}>
                      <Text style={styles.draftEventTitle} numberOfLines={1}>
                        {draft.eventTitle}
                      </Text>
                      <StatusBadge
                        label={
                          draft.syncStatus === 'draft'
                            ? 'Local Draft'
                            : draft.syncStatus === 'pending_sync'
                            ? 'Pending Sync'
                            : draft.syncStatus === 'synced'
                            ? 'Synced to HQ'
                            : 'Sync Failed'
                        }
                        variant={getSyncVariant(draft.syncStatus)}
                        size="sm"
                      />
                    </View>

                    <Text style={styles.draftMeta}>
                      Created: {draft.createdAt} • Leader: {draft.contingentLeaderName}
                    </Text>

                    <View style={styles.contingentRow}>
                      <Users size={13} color={Palette.slate500} style={styles.contingentIcon} />
                      <Text style={styles.contingentText}>
                        Contingent: {draft.studentIds.length} candidate(s)
                      </Text>
                    </View>

                    {/* Discard Confirmation Dialog */}
                    {isDiscardConfirming ? (
                      <View style={styles.discardConfirmBox}>
                        <Text style={styles.discardConfirmText}>
                          Discard this registration draft permanently?
                        </Text>
                        <View style={styles.discardActionRow}>
                          <Button
                            label="Cancel"
                            onPress={() => setDiscardingId(null)}
                            variant="outline"
                            size="sm"
                            style={styles.halfBtn}
                          />
                          <Button
                            label="Confirm Discard"
                            onPress={() => handleDiscardDraft(draft.id)}
                            variant="danger"
                            size="sm"
                            style={styles.halfBtn}
                          />
                        </View>
                      </View>
                    ) : (
                      <View style={styles.actionsRow}>
                        {draft.syncStatus !== 'synced' ? (
                          <Button
                            label={isSyncing ? 'Syncing...' : 'Sync to State HQ'}
                            onPress={() => handleSyncDraft(draft.id)}
                            variant="primary"
                            size="sm"
                            disabled={isSyncing}
                            leftIcon={
                              isSyncing ? (
                                <Clock size={14} color={Palette.white} />
                              ) : (
                                <RefreshCw size={14} color={Palette.white} />
                              )
                            }
                            style={styles.syncBtn}
                          />
                        ) : (
                          <View style={styles.syncedTag}>
                            <CheckCircle2 size={14} color={Palette.green700} style={styles.syncedIcon} />
                            <Text style={styles.syncedText}>Synced</Text>
                          </View>
                        )}

                        <Pressable
                          onPress={() => setDiscardingId(draft.id)}
                          accessible={true}
                          accessibilityRole="button"
                          accessibilityLabel="Discard draft"
                          style={styles.trashBtn}>
                          <Trash2 size={16} color={Palette.dangerText} />
                        </Pressable>
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </ScrollView>

          {/* Bottom Action */}
          <View style={styles.footerBar}>
            <Button
              label="Close Queue"
              onPress={onClose}
              variant="outline"
              style={styles.fullWidthBtn}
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
    backgroundColor: 'rgba(15, 37, 55, 0.65)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: Palette.white,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    maxHeight: '90%',
    minHeight: 480,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate200,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  headerIcon: {
    marginRight: Spacing.sm,
  },
  modalTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  modalSubtitle: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    marginTop: 1,
  },
  closeBtn: {
    minWidth: TouchTarget.minWidth,
    minHeight: TouchTarget.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disclaimerBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Palette.amber50,
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.amber100,
  },
  disclaimerIcon: {
    marginRight: Spacing.xs,
    marginTop: 2,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 10,
    color: Palette.amber700,
    lineHeight: 14,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  centeredBox: {
    paddingVertical: Spacing.xxl,
    alignItems: 'center',
  },
  emptyBox: {
    paddingVertical: Spacing.xxl,
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
  },
  emptyIcon: {
    marginBottom: Spacing.sm,
  },
  emptyTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate700,
  },
  emptyDesc: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  draftCard: {
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  draftHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  draftEventTitle: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    flex: 1,
    marginRight: Spacing.xs,
  },
  draftMeta: {
    fontSize: 11,
    color: Palette.slate500,
    marginBottom: 4,
  },
  contingentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  contingentIcon: {
    marginRight: 4,
  },
  contingentText: {
    fontSize: 11,
    color: Palette.slate700,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Palette.slate200,
  },
  syncBtn: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  trashBtn: {
    minWidth: TouchTarget.minWidth,
    minHeight: TouchTarget.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xs,
  },
  syncedTag: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  syncedIcon: {
    marginRight: 4,
  },
  syncedText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.green700,
  },
  discardConfirmBox: {
    backgroundColor: Palette.dangerBg,
    borderRadius: BorderRadius.sm,
    padding: Spacing.sm,
    marginTop: Spacing.xs,
    borderWidth: 1,
    borderColor: Palette.dangerBorder,
  },
  discardConfirmText: {
    fontSize: 11,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.dangerText,
    marginBottom: Spacing.xs,
  },
  discardActionRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  halfBtn: {
    flex: 1,
  },
  footerBar: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Palette.slate200,
    backgroundColor: Palette.white,
  },
  fullWidthBtn: {
    width: '100%',
  },
});
