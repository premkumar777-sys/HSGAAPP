import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Award,
  FilterX,
  RefreshCw,
  Shield,
  ShieldAlert,
} from 'lucide-react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Card, EmptyState, ErrorState, LoadingIndicator } from '@/components/ui';
import {
  AssessmentCard,
  AssessmentDetailView,
  AssessmentQueueFilter,
  StatusFilterOption,
} from '@/components/assessment';
import {
  AssessmentDecisionResult,
  AssessmentQueueMetrics,
  BadgeAssessmentDetail,
  BadgeAssessmentItem,
} from '@/services/types';
import { assessmentService } from '@/services/assessmentService';

export default function BadgeAssessmentScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ assessmentId?: string }>();

  // Selected assessment state (can be initialized from route query param)
  const routeAssessmentId =
    typeof params.assessmentId === 'string' ? params.assessmentId : null;
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string | null>(
    routeAssessmentId
  );

  // Queue state
  const [queueItems, setQueueItems] = useState<BadgeAssessmentItem[]>([]);
  const [metrics, setMetrics] = useState<AssessmentQueueMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilterOption>('all');

  // Detail view state
  const [detailItem, setDetailItem] = useState<BadgeAssessmentDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(Boolean(routeAssessmentId));

  // Change the selected assessment and reset the detail view in one place,
  // so the detail effect below only has to fetch.
  const selectAssessment = useCallback((id: string | null) => {
    setSelectedAssessmentId(id);
    setDetailItem(null);
    setLoadingDetail(Boolean(id));
  }, []);

  // Sync when the route's assessmentId param changes (adjust state during
  // render instead of in an effect).
  const [prevRouteAssessmentId, setPrevRouteAssessmentId] = useState(routeAssessmentId);
  if (routeAssessmentId !== prevRouteAssessmentId) {
    setPrevRouteAssessmentId(routeAssessmentId);
    if (routeAssessmentId) {
      selectAssessment(routeAssessmentId);
    }
  }

  // Load Assessment Queue & Metrics
  // Load queue & metrics. State is set only in promise callbacks; results
  // from a stale run are ignored. Retry bumps reloadKey.
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([assessmentService.getAssessments(), assessmentService.getQueueMetrics()])
      .then(([items, metricData]) => {
        if (!active) return;
        setQueueItems(items);
        setMetrics(metricData);
        setError(null);
      })
      .catch(() => {
        if (active) setError('Unable to load testing board assessment queue. Please retry.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const loadQueue = () => {
    setLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  };

  // Load Detail when selectedAssessmentId changes
  useEffect(() => {
    let isMounted = true;
    if (!selectedAssessmentId) {
      return;
    }

    assessmentService
      .getAssessmentById(selectedAssessmentId)
      .then((detail) => {
        if (isMounted) {
          setDetailItem(detail ?? null);
          setLoadingDetail(false);
        }
      })
      .catch(() => {
        if (isMounted) {
          setDetailItem(null);
          setLoadingDetail(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [selectedAssessmentId]);

  // Handle Android hardware back navigation
  useEffect(() => {
    const onBackPress = () => {
      if (selectedAssessmentId) {
        selectAssessment(null);
        return true;
      }
      return false;
    };

    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [selectedAssessmentId, selectAssessment]);

  // Filtered Queue computation
  const filteredQueue = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return queueItems.filter((item) => {
      const matchesStatus =
        statusFilter === 'all' ? true : item.status === statusFilter;

      const matchesSearch =
        !q ||
        item.studentName.toLowerCase().includes(q) ||
        item.memberId.toLowerCase().includes(q) ||
        item.badgeName.toLowerCase().includes(q) ||
        item.patrolName.toLowerCase().includes(q);

      return matchesStatus && matchesSearch;
    });
  }, [queueItems, searchQuery, statusFilter]);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setStatusFilter('all');
  }, []);

  const handleSelectAssessment = (id: string) => {
    selectAssessment(id);
  };

  const handleDecisionUpdated = (_res: AssessmentDecisionResult) => {
    // Refresh both queue and detail
    loadQueue();
    if (selectedAssessmentId) {
      assessmentService.getAssessmentById(selectedAssessmentId).then((updated) => {
        setDetailItem(updated ?? null);
      });
    }
  };

  // --- DETAIL VIEW RENDERING ---
  if (selectedAssessmentId) {
    if (loadingDetail) {
      return (
        <SafeAreaView style={styles.safeArea} edges={['bottom']}>
          <Stack.Screen options={{ title: 'Assessment Review' }} />
          <View style={styles.centerContainer}>
            <LoadingIndicator message="Loading Candidate Assessment Dossier..." />
          </View>
        </SafeAreaView>
      );
    }

    if (!detailItem) {
      return (
        <SafeAreaView style={styles.safeArea} edges={['bottom']}>
          <Stack.Screen options={{ title: 'Assessment Not Found' }} />
          <View style={styles.errorContainer}>
            <Card style={styles.errorCard}>
              <EmptyState
                title="Assessment Dossier Not Found"
                description={`No active testing board record matching ID "${selectedAssessmentId}" was found.`}
                icon={<Award size={40} color={Palette.slate400} />}
                actionLabel="Return to Queue"
                onAction={() => selectAssessment(null)}
              />
            </Card>
          </View>
        </SafeAreaView>
      );
    }

    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <Stack.Screen options={{ title: `${detailItem.badgeName} Review` }} />
        <AssessmentDetailView
          assessment={detailItem}
          onBack={() => selectAssessment(null)}
          onDecisionUpdated={handleDecisionUpdated}
        />
      </SafeAreaView>
    );
  }

  // --- QUEUE LIST RENDERING ---
  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen options={{ title: 'Proficiency Badge Testing' }} />

      {/* Filter and Search Bar */}
      <AssessmentQueueFilter
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        metrics={metrics}
        onResetFilters={handleResetFilters}
        totalFiltered={filteredQueue.length}
      />

      <ScrollView style={styles.queueContainer} contentContainerStyle={styles.scrollContent}>
        {/* Banner with Prototype Context */}
        <View style={styles.banner}>
          <Award size={20} color={Palette.amber700} style={styles.bannerIcon} />
          <View style={styles.bannerTextContainer}>
            <Text style={styles.bannerTitle}>Testing Board Assessor Queue</Text>
            <Text style={styles.bannerDesc}>
              Review practical testing submissions, verify scoutcraft evidence, and record District Board decisions. Submissions in this preview operate via local mock adapters.
            </Text>
          </View>
        </View>

        {/* Loading State */}
        {loading && (
          <View style={styles.centerContainer}>
            <LoadingIndicator message="Loading Testing Board Queue..." />
          </View>
        )}

        {/* Error State */}
        {!loading && error && (
          <ErrorState
            title="Unable to Load Queue"
            message={error}
            onRetry={loadQueue}
          />
        )}

        {/* Empty State */}
        {!loading && !error && filteredQueue.length === 0 && (
          <Card style={styles.emptyCard}>
            <EmptyState
              title="No Assessments Found"
              description={
                searchQuery.trim().length > 0 || statusFilter !== 'all'
                  ? 'No candidate submissions match your active search and filter criteria.'
                  : 'There are currently no badge assessments pending testing board review.'
              }
              icon={<Award size={36} color={Palette.slate400} />}
              actionLabel={
                searchQuery.trim().length > 0 || statusFilter !== 'all'
                  ? 'Reset All Filters'
                  : undefined
              }
              onAction={
                searchQuery.trim().length > 0 || statusFilter !== 'all'
                  ? handleResetFilters
                  : undefined
              }
            />
          </Card>
        )}

        {/* Assessment Cards */}
        {!loading && !error && filteredQueue.length > 0 && (
          <View style={styles.cardList}>
            {filteredQueue.map((item) => (
              <AssessmentCard
                key={item.id}
                assessment={item}
                onPress={handleSelectAssessment}
              />
            ))}
          </View>
        )}

        {/* Technical Boundary Disclaimer */}
        <View style={styles.invariantBox}>
          <ShieldAlert size={16} color={Palette.slate500} style={styles.invariantIcon} />
          <Text style={styles.invariantText}>
            Server Boundary Rule: Official badge awards and certificates become legally valid when committed via atomic database transactions with certified assessor credentials in Phase 2.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.slate50,
  },
  queueContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  banner: {
    flexDirection: 'row',
    backgroundColor: Palette.amber50,
    borderWidth: 1,
    borderColor: Palette.amber100,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  bannerIcon: {
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  bannerTextContainer: {
    flex: 1,
  },
  bannerTitle: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.amber700,
    marginBottom: 2,
  },
  bannerDesc: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate700,
    lineHeight: Typography.lineHeights.sm,
  },
  centerContainer: {
    paddingVertical: Spacing.xxxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorContainer: {
    padding: Spacing.lg,
  },
  errorCard: {
    backgroundColor: Palette.white,
    paddingVertical: Spacing.md,
  },
  emptyCard: {
    backgroundColor: Palette.white,
    paddingVertical: Spacing.md,
  },
  cardList: {
    marginTop: Spacing.xs,
  },
  invariantBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.slate100,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginTop: Spacing.lg,
  },
  invariantIcon: {
    marginRight: Spacing.sm,
  },
  invariantText: {
    flex: 1,
    fontSize: 11,
    color: Palette.slate600,
    lineHeight: 14,
  },
});
