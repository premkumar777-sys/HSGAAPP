import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Award,
  FileQuestion,
  ShieldAlert,
} from 'lucide-react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import {
  Button,
  Card,
  EmptyState,
  LoadingIndicator,
} from '@/components/ui';
import {
  StudentAttendanceCard,
  StudentBadgeHistory,
  StudentCampHistory,
  StudentProfileHeader,
  StudentRecommendationModal,
  StudentSyllabusChecklist,
} from '@/components/student';
import { StudentDetail, StudentRecommendationResult } from '@/services/types';
import { studentService } from '@/services/studentService';

export default function StudentDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ studentId?: string }>();
  const studentId = typeof params.studentId === 'string' ? params.studentId : undefined;

  const [loading, setLoading] = useState(Boolean(studentId));
  const [student, setStudent] = useState<StudentDetail | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Bumped to refetch. State is set only in promise callbacks, and results
  // from a stale run are ignored.
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!studentId) return;
    let active = true;
    studentService
      .getStudentDetail(studentId)
      .then((data) => {
        if (active) setStudent(data ?? null);
      })
      .catch(() => {
        if (active) setStudent(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [studentId, reloadKey]);

  const loadStudentData = () => {
    if (!studentId) return;
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  const handleRecommendationSuccess = (_result: StudentRecommendationResult) => {
    // Reload student details to reflect new recommendation in badge history
    loadStudentData();
  };

  const handleBackToRoster = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/students');
    }
  };

  // State: Loading
  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <Stack.Screen options={{ title: 'Scout Profile' }} />
        <View style={styles.centerContainer}>
          <LoadingIndicator message="Loading Scout & Guide Member Record..." />
        </View>
      </SafeAreaView>
    );
  }

  // State: Missing or Invalid Student ID
  if (!studentId || !student) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <Stack.Screen options={{ title: 'Member Not Found' }} />
        <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
          <Card style={styles.errorCard}>
            <EmptyState
              title="Scout Record Not Found"
              description={
                studentId
                  ? `No active membership record found matching identifier "${studentId}". The record may have been transferred or deactivated.`
                  : 'No student identifier was provided in the route request. Please select a student from the Troop Register.'
              }
              icon={<FileQuestion size={44} color={Palette.slate400} />}
              actionLabel="Return to Troop Register"
              onAction={handleBackToRoster}
            />
          </Card>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // State: Valid Student Detail View
  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen
        options={{
          title: student.fullName,
          headerBackTitle: 'Roster',
        }}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={true}>
        {/* Profile Card & Identity Metadata */}
        <StudentProfileHeader student={student} />

        {/* Attendance Record & Discipline Card */}
        <StudentAttendanceCard
          attendanceRate={student.attendanceRate}
          paradesAttended={student.paradesAttended}
          totalParadesConducted={student.totalParadesConducted}
          lastSeenDate={student.lastSeenDate}
        />

        {/* Syllabus Progress Checklist (Pravesh -> Tritiya Sopan) */}
        <StudentSyllabusChecklist stages={student.syllabusStages} />

        {/* Proficiency Badges History */}
        <StudentBadgeHistory badges={student.badges} />

        {/* Camp & Outdoor Participation */}
        <StudentCampHistory camps={student.campsAttended} />

        {/* Bottom Recommendation Action Card */}
        <Card style={styles.actionCard}>
          <View style={styles.actionCardContent}>
            <View style={styles.actionIconCol}>
              <Award size={22} color={Palette.navy800} />
            </View>
            <View style={styles.actionTextCol}>
              <Text style={styles.actionCardTitle}>Advancement Nomination</Text>
              <Text style={styles.actionCardDesc}>
                Nominate {student.fullName} for practical assessment before the District Testing Board.
              </Text>
            </View>
          </View>
          <Button
            label="Recommend for Rank Assessment"
            onPress={() => setIsModalOpen(true)}
            variant="primary"
            leftIcon={<Award size={18} color={Palette.white} />}
          />
        </Card>

        {/* Operational Security Disclaimers */}
        <View style={styles.footerNote}>
          <ShieldAlert size={14} color={Palette.slate400} style={styles.footerIcon} />
          <Text style={styles.footerNoteText}>
            Hindustan Scouts & Guides Association (Telangana State Branch). Candidate advancement records are verified in compliance with the State Training Scheme.
          </Text>
        </View>
      </ScrollView>

      {/* Recommendation Submission Modal */}
      <StudentRecommendationModal
        visible={isModalOpen}
        student={student}
        onClose={() => setIsModalOpen(false)}
        onRecommendationSuccess={handleRecommendationSuccess}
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
    padding: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  loadingText: {
    marginTop: Spacing.md,
    fontSize: Typography.fontSizes.sm,
    color: Palette.slate600,
  },
  errorCard: {
    backgroundColor: Palette.white,
    paddingVertical: Spacing.md,
    marginTop: Spacing.xl,
  },
  actionCard: {
    backgroundColor: Palette.white,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  actionCardContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  actionIconCol: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.navy50,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  actionTextCol: {
    flex: 1,
  },
  actionCardTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
  },
  actionCardDesc: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    lineHeight: 16,
    marginTop: 2,
  },
  footerNote: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  footerIcon: {
    marginRight: Spacing.xs,
  },
  footerNoteText: {
    flex: 1,
    fontSize: 11,
    color: Palette.slate500,
    lineHeight: 15,
  },
});
