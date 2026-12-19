import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Award, BookOpen, CheckCircle2, ChevronRight, Lock } from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Card, CardBody, Header, StatusBadge } from '@/components/ui';

interface SyllabusStage {
  id: string;
  rank: string;
  levelTitle: string;
  description: string;
  requirementsCount: number;
  completedCount: number;
  status: 'completed' | 'in_progress' | 'locked';
}

export default function TrainingScreen() {
  const stages: SyllabusStage[] = [
    {
      id: 'stg_1',
      rank: 'Pravesh',
      levelTitle: 'Scout Promise, Law & Motto',
      description: 'Foundational scout discipline, uniform code, salute, and sign.',
      requirementsCount: 6,
      completedCount: 6,
      status: 'completed',
    },
    {
      id: 'stg_2',
      rank: 'Pratham Sopan',
      levelTitle: 'Basic Scoutcraft & First Aid',
      description: 'Whippings, sheet bend, clove hitch, compass bearings, patrol flags.',
      requirementsCount: 10,
      completedCount: 10,
      status: 'completed',
    },
    {
      id: 'stg_3',
      rank: 'Dwitiya Sopan',
      levelTitle: 'Pioneering & Wilderness Safety',
      description: 'Square lashing, shear lashing, estimation, 6km hike report, camp cooking.',
      requirementsCount: 12,
      completedCount: 9,
      status: 'in_progress',
    },
    {
      id: 'stg_4',
      rank: 'Tritiya Sopan',
      levelTitle: 'Advanced Expedition & Community Service',
      description: 'Tripod lashing, star study, 10km cycle expedition, 2 proficiency badges.',
      requirementsCount: 14,
      completedCount: 0,
      status: 'locked',
    },
    {
      id: 'stg_5',
      rank: 'Rajya Puraskar',
      levelTitle: "State Governor's Scout Award",
      description: 'Testing camp evaluated by State Headquarters Board of Examiners.',
      requirementsCount: 8,
      completedCount: 0,
      status: 'locked',
    },
    {
      id: 'stg_6',
      rank: 'Rashtrapati Scout',
      levelTitle: "President's Scout Award",
      description: 'Highest national award administered by National Headquarters.',
      requirementsCount: 6,
      completedCount: 0,
      status: 'locked',
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <Header
        title="Training Progression"
        subtitle="HSGA Official Syllabus Stages"
      />

      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
        <View style={styles.introCard}>
          <BookOpen size={20} color={Palette.navy800} style={styles.introIcon} />
          <View style={styles.introTextWrapper}>
            <Text style={styles.introTitle}>Syllabus Tracking & Practical Verification</Text>
            <Text style={styles.introText}>
              Scout progression requires practical evidence and Unit Leader sign-off before submission to the District Assessment Board.
            </Text>
          </View>
        </View>

        {stages.map((stage) => {
          const isCompleted = stage.status === 'completed';
          const isInProgress = stage.status === 'in_progress';

          return (
            <Card key={stage.id} style={styles.stageCard}>
              <CardBody style={styles.cardBody}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.rankBadgeRow}>
                    <Text style={styles.rankName}>{stage.rank}</Text>
                    <StatusBadge
                      label={
                        isCompleted
                          ? 'Completed'
                          : isInProgress
                          ? 'In Progress'
                          : 'Locked'
                      }
                      variant={
                        isCompleted
                          ? 'success'
                          : isInProgress
                          ? 'warning'
                          : 'neutral'
                      }
                      size="sm"
                    />
                  </View>

                  {isCompleted ? (
                    <CheckCircle2 size={18} color={Palette.green700} />
                  ) : isInProgress ? (
                    <Award size={18} color={Palette.amber600} />
                  ) : (
                    <Lock size={16} color={Palette.slate400} />
                  )}
                </View>

                <Text style={styles.levelTitle}>{stage.levelTitle}</Text>
                <Text style={styles.description}>{stage.description}</Text>

                <View style={styles.progressRow}>
                  <Text style={styles.progressText}>
                    {stage.completedCount} of {stage.requirementsCount} requirements completed
                  </Text>
                  <ChevronRight size={16} color={Palette.slate400} />
                </View>
              </CardBody>
            </Card>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.white,
  },
  container: {
    flex: 1,
    backgroundColor: Palette.slate50,
  },
  scrollContent: {
    padding: Spacing.lg,
  },
  introCard: {
    flexDirection: 'row',
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.slate200,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  introIcon: {
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  introTextWrapper: {
    flex: 1,
  },
  introTitle: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
    marginBottom: 2,
  },
  introText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    lineHeight: Typography.lineHeights.sm,
  },
  stageCard: {
    marginBottom: Spacing.md,
    backgroundColor: Palette.white,
  },
  cardBody: {
    padding: Spacing.lg,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  rankBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  rankName: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate900,
  },
  levelTitle: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate700,
    marginTop: 2,
    marginBottom: 4,
  },
  description: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    lineHeight: Typography.lineHeights.xs,
    marginBottom: Spacing.md,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Palette.slate100,
  },
  progressText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    fontWeight: Typography.fontWeights.medium,
  },
});
