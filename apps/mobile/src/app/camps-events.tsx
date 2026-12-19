import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AlertCircle,
  Calendar,
  CloudOff,
  Download,
  FileText,
  FilterX,
  Info,
  RefreshCw,
  Shield,
  Tent,
} from 'lucide-react-native';
import { Stack, useLocalSearchParams } from 'expo-router';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Card, EmptyState, ErrorState, LoadingIndicator, StatusBadge } from '@/components/ui';
import {
  CampMusterRollModal,
  CategoryFilterOption,
  EventCard,
  EventDetailView,
  EventFilterBar,
  LevelFilterOption,
  OfflineDraftsModal,
  ParticipantRegistrationModal,
  TimeFilterOption,
} from '@/components/events';
import {
  CampEvent,
  CampEventDetail,
  CampRegistrationResult,
} from '@/services/types';
import { eventService } from '@/services/eventService';

export default function CampsEventsScreen() {
  const params = useLocalSearchParams<{ eventId?: string }>();

  // Event list state
  const [events, setEvents] = useState<CampEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter criteria state
  const [searchQuery, setSearchQuery] = useState('');
  const [timeFilter, setTimeFilter] = useState<TimeFilterOption>('upcoming');
  const [levelFilter, setLevelFilter] = useState<LevelFilterOption>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilterOption>('all');

  // Offline Drafts tracking
  const [offlineDraftsCount, setOfflineDraftsCount] = useState(0);

  // Drill-down detail state
  const routeEventId = typeof params.eventId === 'string' ? params.eventId : null;
  const [selectedEventId, setSelectedEventId] = useState<string | null>(routeEventId);
  const [detailEvent, setDetailEvent] = useState<CampEventDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(Boolean(routeEventId));
  const [detailError, setDetailError] = useState<string | null>(null);

  // Change the selected event and reset the detail view in one place, so the
  // detail effect below only has to fetch.
  const selectEvent = useCallback((id: string | null) => {
    setSelectedEventId(id);
    setDetailEvent(null);
    setDetailError(null);
    setLoadingDetail(Boolean(id));
  }, []);

  // Sync when the route's eventId param changes (adjust state during render
  // instead of in an effect).
  const [prevRouteEventId, setPrevRouteEventId] = useState(routeEventId);
  if (routeEventId !== prevRouteEventId) {
    setPrevRouteEventId(routeEventId);
    if (routeEventId) {
      selectEvent(routeEventId);
    }
  }

  // Modal visibility states
  const [isRegModalOpen, setIsRegModalOpen] = useState(false);
  const [isMusterModalOpen, setIsMusterModalOpen] = useState(false);
  const [isDraftsModalOpen, setIsDraftsModalOpen] = useState(false);

  // Refresh count of offline drafts
  const refreshDraftsCount = useCallback(async () => {
    try {
      const drafts = await eventService.getOfflineDrafts();
      setOfflineDraftsCount(drafts.length);
    } catch {
      // Non-blocking in frontend prototype
    }
  }, []);

  // Load events list according to active filters
  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await eventService.getEvents({
        searchQuery: searchQuery.trim(),
        level: levelFilter,
        category: categoryFilter,
        timeFilter,
      });
      setEvents(data);
    } catch {
      setError('Unable to load camps, events and circulars. Please check your connection and retry.');
    } finally {
      setLoading(false);
    }
  }, [searchQuery, levelFilter, categoryFilter, timeFilter]);

  // Load event detail when selectedEventId changes
  const loadDetail = useCallback(async (eventId: string) => {
    setLoadingDetail(true);
    setDetailError(null);
    try {
      const item = await eventService.getEventDetail(eventId);
      if (item) {
        setDetailEvent(item);
      } else {
        setDetailError('The requested camp or circular was not found.');
      }
    } catch {
      setDetailError('Unable to load event details. Please retry.');
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  // Initial load and filter change trigger. State is set only in promise
  // callbacks; results from a stale run (older filters) are ignored. The
  // current list stays visible until new results arrive.
  useEffect(() => {
    let active = true;
    eventService
      .getEvents({
        searchQuery: searchQuery.trim(),
        level: levelFilter,
        category: categoryFilter,
        timeFilter,
      })
      .then((data) => {
        if (!active) return;
        setEvents(data);
        setError(null);
      })
      .catch(() => {
        if (active) {
          setError('Unable to load camps, events and circulars. Please check your connection and retry.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    eventService
      .getOfflineDrafts()
      .then((drafts) => {
        if (active) setOfflineDraftsCount(drafts.length);
      })
      .catch(() => {
        // Non-blocking in frontend prototype
      });
    return () => {
      active = false;
    };
  }, [searchQuery, levelFilter, categoryFilter, timeFilter]);

  // Fetch detail when the selected event changes (state was reset by selectEvent)
  useEffect(() => {
    if (!selectedEventId) return;
    let active = true;
    eventService
      .getEventDetail(selectedEventId)
      .then((item) => {
        if (!active) return;
        if (item) {
          setDetailEvent(item);
        } else {
          setDetailError('The requested camp or circular was not found.');
        }
      })
      .catch(() => {
        if (active) setDetailError('Unable to load event details. Please retry.');
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });
    return () => {
      active = false;
    };
  }, [selectedEventId]);

  // Handle Android hardware back navigation
  useEffect(() => {
    const onBackPress = () => {
      if (isRegModalOpen) {
        setIsRegModalOpen(false);
        return true;
      }
      if (isMusterModalOpen) {
        setIsMusterModalOpen(false);
        return true;
      }
      if (isDraftsModalOpen) {
        setIsDraftsModalOpen(false);
        return true;
      }
      if (selectedEventId) {
        selectEvent(null);
        return true;
      }
      return false;
    };

    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [isRegModalOpen, isMusterModalOpen, isDraftsModalOpen, selectedEventId, selectEvent]);

  // Handle Reset Filters
  const handleResetFilters = () => {
    setSearchQuery('');
    setTimeFilter('upcoming');
    setLevelFilter('all');
    setCategoryFilter('all');
  };

  // Handle simulated Circular download/inspection
  const handleDownloadCircular = (targetEvent: CampEvent | CampEventDetail) => {
    const circularRef = targetEvent.circularRef || 'HSGA/TSB/CIR-2026/048';
    Alert.alert(
      'Official Circular Document',
      `Reference: ${circularRef}\n\nTitle: ${targetEvent.title}\nIssued By: ${targetEvent.organizer}\nDate: ${targetEvent.dateRangeDisplay}\n\nNotice: This mobile application indexes official circulars for offline troop inspection. In a production deployment, authenticated PDF downloads are synchronized from State Headquarters.`,
      [{ text: 'Close', style: 'default' }]
    );
  };

  // Handle successful participant registration
  const handleRegistrationSuccess = (result: CampRegistrationResult) => {
    // Refresh event detail and drafts count
    refreshDraftsCount();
    if (selectedEventId) {
      loadDetail(selectedEventId);
    }
    loadEvents();
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    timeFilter !== 'upcoming' ||
    levelFilter !== 'all' ||
    categoryFilter !== 'all';

  // ---------------------------------------------------------------------------
  // RENDER: EVENT DETAIL SCREEN (DRILL-DOWN)
  // ---------------------------------------------------------------------------
  if (selectedEventId) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <Stack.Screen
          options={{
            headerTitle: detailEvent ? detailEvent.title : 'Event Details',
            headerShown: true,
          }}
        />

        {loadingDetail ? (
          <View style={styles.centerContainer}>
            <LoadingIndicator message="Loading event details and circular..." />
          </View>
        ) : detailError ? (
          <View style={styles.contentPadding}>
            <ErrorState
              title="Event Not Found"
              message={detailError}
              onRetry={() => loadDetail(selectedEventId)}
            />
            <Pressable
              style={styles.backButton}
              onPress={() => selectEvent(null)}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Return to events list"
            >
              <Text style={styles.backButtonText}>← Return to Camps & Circulars</Text>
            </Pressable>
          </View>
        ) : detailEvent ? (
          <>
            <EventDetailView
              event={detailEvent}
              onBack={() => selectEvent(null)}
              onOpenRegistration={() => setIsRegModalOpen(true)}
              onOpenMusterRoll={() => setIsMusterModalOpen(true)}
              onOpenOfflineDrafts={() => setIsDraftsModalOpen(true)}
              onDownloadCircular={() => handleDownloadCircular(detailEvent)}
            />

            {/* Registration Modal */}
            <ParticipantRegistrationModal
              visible={isRegModalOpen}
              event={detailEvent}
              onClose={() => setIsRegModalOpen(false)}
              onRegistrationSuccess={handleRegistrationSuccess}
            />

            {/* Muster Roll Modal */}
            <CampMusterRollModal
              visible={isMusterModalOpen}
              event={detailEvent}
              onClose={() => setIsMusterModalOpen(false)}
            />

            {/* Offline Drafts Modal */}
            <OfflineDraftsModal
              visible={isDraftsModalOpen}
              onClose={() => {
                setIsDraftsModalOpen(false);
                refreshDraftsCount();
              }}
              onDraftSynced={() => {
                refreshDraftsCount();
                loadEvents();
                if (selectedEventId) {
                  loadDetail(selectedEventId);
                }
              }}
            />
          </>
        ) : null}
      </SafeAreaView>
    );
  }

  // ---------------------------------------------------------------------------
  // RENDER: EVENT DISCOVERY LIST
  // ---------------------------------------------------------------------------
  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen
        options={{
          headerTitle: 'Camps & Event Circulars',
          headerShown: true,
        }}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top Header Card */}
        <Card style={styles.headerCard}>
          <View style={styles.headerCardInner}>
            <View style={styles.headerIconWrapper}>
              <Tent size={24} color={Palette.green700} />
            </View>

            <View style={styles.headerTextWrapper}>
              <View style={styles.headerTitleRow}>
                <Text style={styles.headerTitle}>Camps, Jamborees & Circulars</Text>
                <StatusBadge
                  label="State Portal"
                  variant="success"
                  size="sm"
                />
              </View>
              <Text style={styles.headerSubtitle}>
                State Headquarters calendar, official circulars, and unit contingent registration portal.
              </Text>
            </View>
          </View>

          {/* Quick Action & Offline Queue Banner */}
          <View style={styles.headerActionBar}>
            <Pressable
              style={styles.offlineQueueButton}
              onPress={() => setIsDraftsModalOpen(true)}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel={`Offline registration queue, ${offlineDraftsCount} drafts`}
            >
              <CloudOff size={15} color={offlineDraftsCount > 0 ? Palette.amber700 : Palette.slate600} />
              <Text style={styles.offlineQueueText}>
                Offline Drafts Queue
              </Text>
              {offlineDraftsCount > 0 ? (
                <View style={styles.badgeCount}>
                  <Text style={styles.badgeCountText}>{offlineDraftsCount}</Text>
                </View>
              ) : (
                <Text style={styles.zeroDraftsText}>(0)</Text>
              )}
            </Pressable>

            <Pressable
              style={styles.refreshButton}
              onPress={() => {
                loadEvents();
                refreshDraftsCount();
              }}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Refresh events calendar"
            >
              <RefreshCw size={14} color={Palette.slate700} />
              <Text style={styles.refreshButtonText}>Refresh</Text>
            </Pressable>
          </View>
        </Card>

        {/* Filter Bar */}
        <EventFilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          timeFilter={timeFilter}
          onTimeFilterChange={setTimeFilter}
          levelFilter={levelFilter}
          onLevelFilterChange={setLevelFilter}
          categoryFilter={categoryFilter}
          onCategoryFilterChange={setCategoryFilter}
          totalFiltered={events.length}
          onResetFilters={handleResetFilters}
        />

        {/* List Content */}
        {loading ? (
          <View style={styles.centerContainer}>
            <LoadingIndicator message="Loading camps & circulars..." />
          </View>
        ) : error ? (
          <ErrorState
            title="Failed to Load Events"
            message={error}
            onRetry={loadEvents}
          />
        ) : events.length === 0 ? (
          <EmptyState
            title={hasActiveFilters ? 'No Matching Events' : 'No Events Scheduled'}
            description={
              hasActiveFilters
                ? 'Try adjusting your search query, timeline, or category filter.'
                : 'No official events or circulars are currently published for this criteria.'
            }
            icon={hasActiveFilters ? <FilterX size={36} color={Palette.slate400} /> : <Calendar size={36} color={Palette.slate400} />}
            actionLabel={hasActiveFilters ? 'Reset Filters' : undefined}
            onAction={hasActiveFilters ? handleResetFilters : undefined}
          />
        ) : (
          <View style={styles.listContainer}>
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                onPress={(id) => selectEvent(id)}
                onViewCircular={handleDownloadCircular}
              />
            ))}
          </View>
        )}

        {/* State HQ Disclaimer & Mock Data Notice */}
        <View style={styles.mockDisclaimer}>
          <Info size={14} color={Palette.slate500} style={styles.disclaimerIcon} />
          <Text style={styles.disclaimerText}>
            Hindustan Scouts & Guides Association (HSGA) Telangana State Branch mobile prototype. Event schedules, circular references, and eligibility constraints are simulated demonstration records. Official participation requires hard-copy authorization by the State Training Commissioner.
          </Text>
        </View>
      </ScrollView>

      {/* Offline Drafts Modal available from the discovery screen */}
      <OfflineDraftsModal
        visible={isDraftsModalOpen}
        onClose={() => {
          setIsDraftsModalOpen(false);
          refreshDraftsCount();
        }}
        onDraftSynced={() => {
          refreshDraftsCount();
          loadEvents();
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.slate50,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxxl,
  },
  contentPadding: {
    padding: Spacing.lg,
  },
  centerContainer: {
    paddingVertical: Spacing.xxxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCard: {
    marginBottom: Spacing.md,
    backgroundColor: Palette.white,
    borderColor: Palette.slate200,
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
  },
  headerCardInner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  headerIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.green50,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  headerTextWrapper: {
    flex: 1,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  headerTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  headerSubtitle: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    lineHeight: Typography.lineHeights.sm,
  },
  headerActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Palette.slate100,
  },
  offlineQueueButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    backgroundColor: Palette.slate100,
    borderRadius: BorderRadius.full,
    minHeight: TouchTarget.minHeight,
    gap: 6,
  },
  offlineQueueText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate700,
  },
  zeroDraftsText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
  },
  badgeCount: {
    backgroundColor: Palette.amber700,
    borderRadius: BorderRadius.full,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  badgeCountText: {
    color: Palette.white,
    fontSize: 10,
    fontWeight: Typography.fontWeights.bold,
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.md,
    minHeight: TouchTarget.minHeight,
    gap: 4,
  },
  refreshButtonText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate700,
    fontWeight: Typography.fontWeights.medium,
  },
  listContainer: {
    gap: Spacing.sm,
  },
  backButton: {
    marginTop: Spacing.md,
    alignSelf: 'center',
    padding: Spacing.sm,
  },
  backButtonText: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.navy800,
    fontWeight: Typography.fontWeights.semibold,
  },
  mockDisclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Palette.slate100,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginTop: Spacing.lg,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  disclaimerIcon: {
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  disclaimerText: {
    flex: 1,
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    lineHeight: Typography.lineHeights.sm,
  },
});
