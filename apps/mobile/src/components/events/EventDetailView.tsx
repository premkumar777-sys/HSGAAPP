import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  FileText,
  MapPin,
  Package,
  Phone,
  Shield,
  Tent,
  User,
  UserPlus,
  Users,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Button, Card, CardBody, StatusBadge } from '@/components/ui';
import { CampEventDetail } from '@/services/types';

interface EventDetailViewProps {
  event: CampEventDetail;
  onBack: () => void;
  onOpenRegistration: () => void;
  onOpenMusterRoll: () => void;
  onOpenOfflineDrafts: () => void;
  onDownloadCircular: () => void;
}

export const EventDetailView: React.FC<EventDetailViewProps> = ({
  event,
  onBack,
  onOpenRegistration,
  onOpenMusterRoll,
  onOpenOfflineDrafts,
  onDownloadCircular,
}) => {
  const isRegistrationOpen = event.status === 'registration_open' && !event.isPastEvent;

  return (
    <View style={styles.container}>
      {/* Top Header Bar */}
      <View style={styles.topBar}>
        <Pressable
          onPress={onBack}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Back to events list"
          style={({ pressed }) => [styles.backBtn, pressed && styles.backBtnPressed]}>
          <ArrowLeft size={20} color={Palette.navy800} />
          <Text style={styles.backBtnText}>Events & Circulars</Text>
        </Pressable>

        <StatusBadge
          label={event.statusDisplay ?? event.status}
          variant={
            event.status === 'registration_open'
              ? 'success'
              : event.status === 'completed'
              ? 'neutral'
              : 'info'
          }
          size="sm"
        />
      </View>

      <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scrollContent}>
        {/* Main Event Card */}
        <Card style={styles.heroCard}>
          <CardBody style={styles.heroCardBody}>
            <View style={styles.levelRow}>
              <StatusBadge
                label={event.levelDisplay}
                variant={
                  event.level === 'state'
                    ? 'warning'
                    : event.level === 'district'
                    ? 'info'
                    : 'neutral'
                }
                size="sm"
              />
              {event.circularRef ? (
                <Text style={styles.refTag}>Circular Ref: {event.circularRef}</Text>
              ) : null}
            </View>

            <Text style={styles.heroTitle}>{event.title}</Text>

            <View style={styles.infoRow}>
              <Calendar size={15} color={Palette.navy800} style={styles.infoIcon} />
              <View style={styles.infoCol}>
                <Text style={styles.infoLabel}>Event Dates</Text>
                <Text style={styles.infoVal}>{event.dateRangeDisplay}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <MapPin size={15} color={Palette.green700} style={styles.infoIcon} />
              <View style={styles.infoCol}>
                <Text style={styles.infoLabel}>Camp Venue & Location</Text>
                <Text style={styles.infoVal}>{event.location}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Building2 size={15} color={Palette.slate600} style={styles.infoIcon} />
              <View style={styles.infoCol}>
                <Text style={styles.infoLabel}>Organising Authority</Text>
                <Text style={styles.infoVal}>{event.organizer ?? 'HSGA Telangana'}</Text>
              </View>
            </View>

            {/* Capacity Progress Bar if seats remaining */}
            {event.seatsRemaining > 0 && !event.isPastEvent ? (
              <View style={styles.capacityBox}>
                <View style={styles.capacityHeaderRow}>
                  <Text style={styles.capacityLabel}>Unit Berths Allocated</Text>
                  <Text style={styles.capacityValue}>
                    {event.seatsRemaining} seats left {event.totalCapacity ? `of ${event.totalCapacity}` : ''}
                  </Text>
                </View>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.min(
                          ((event.totalCapacity! - event.seatsRemaining) / event.totalCapacity!) * 100,
                          100
                        )}%`,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.closingDateText}>
                  Registration closes: {event.registrationClosesDate}
                </Text>
              </View>
            ) : null}
          </CardBody>
        </Card>

        {/* Prototype Mock-Data Disclosure Banner */}
        <View style={styles.mockBanner}>
          <Shield size={16} color={Palette.slate500} style={styles.mockBannerIcon} />
          <View style={styles.mockBannerTextCol}>
            <Text style={styles.mockBannerTitle}>Mock Event Module Demonstration</Text>
            <Text style={styles.mockBannerDesc}>
              Event descriptions and circular entries represent standard scouting operations. Live registrations, quota reservations, and payment reconciliations operate via local prototype adapters.
            </Text>
          </View>
        </View>

        {/* Event Narrative Description */}
        <Card style={styles.sectionCard}>
          <CardBody style={styles.sectionCardBody}>
            <Text style={styles.sectionHeading}>Event Overview & Programme</Text>
            <Text style={styles.bodyDescription}>{event.description}</Text>

            {event.feeDisplay ? (
              <View style={styles.feeBox}>
                <Text style={styles.feeLabel}>Camp Mess & Lodging Fee:</Text>
                <Text style={styles.feeValue}>{event.feeDisplay}</Text>
              </View>
            ) : null}
          </CardBody>
        </Card>

        {/* Eligibility & Prerequisites Card */}
        <Card style={styles.sectionCard}>
          <CardBody style={styles.sectionCardBody}>
            <Text style={styles.sectionHeading}>Participation Prerequisites</Text>

            <View style={styles.bulletRow}>
              <CheckCircle2 size={15} color={Palette.green700} style={styles.bulletIcon} />
              <Text style={styles.bulletText}>{event.prerequisiteSummary}</Text>
            </View>

            <View style={styles.eligibleSectionsRow}>
              <Text style={styles.subhead}>Eligible Sections:</Text>
              <View style={styles.sectionsPillRow}>
                {event.eligibleSections.map((sec) => (
                  <View key={sec} style={styles.sectionPill}>
                    <Text style={styles.sectionPillText}>{sec}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.criteriaDisclaimer}>
              <AlertTriangle size={13} color={Palette.amber700} style={styles.discIcon} />
              <Text style={styles.criteriaDisclaimerText}>
                Unconfirmed requirements disclaimer: Final quota rules and section age brackets are subject to confirmation by the State Training Commissioner (PRD Section 19).
              </Text>
            </View>
          </CardBody>
        </Card>

        {/* Required Documents & Equipment */}
        <Card style={styles.sectionCard}>
          <CardBody style={styles.sectionCardBody}>
            <Text style={styles.sectionHeading}>Mandatory Documentation</Text>
            {event.requiredDocuments.map((doc, idx) => (
              <View key={idx} style={styles.bulletRow}>
                <FileCheck2 size={15} color={Palette.navy800} style={styles.bulletIcon} />
                <Text style={styles.bulletText}>{doc}</Text>
              </View>
            ))}

            {event.requiredGear.length > 0 ? (
              <View style={styles.gearSection}>
                <Text style={styles.sectionHeading}>Required Personal Gear</Text>
                {event.requiredGear.map((gear, idx) => (
                  <View key={idx} style={styles.bulletRow}>
                    <Package size={15} color={Palette.green700} style={styles.bulletIcon} />
                    <Text style={styles.bulletText}>{gear}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </CardBody>
        </Card>

        {/* Official Circular Preview & Download */}
        <Card style={styles.sectionCard}>
          <CardBody style={styles.sectionCardBody}>
            <View style={styles.circularHeaderRow}>
              <FileText size={18} color={Palette.navy800} style={styles.circularIcon} />
              <Text style={styles.sectionHeading}>Official Circular Document</Text>
            </View>
            <Text style={styles.circularSummaryText}>{event.circularSummary}</Text>

            <Button
              label="Download Official Circular PDF"
              onPress={onDownloadCircular}
              variant="outline"
              size="sm"
              leftIcon={<Download size={14} color={Palette.navy800} />}
              style={styles.circularDownloadBtn}
            />
          </CardBody>
        </Card>

        {/* Contact Desk */}
        <Card style={styles.sectionCard}>
          <CardBody style={styles.sectionCardBody}>
            <Text style={styles.sectionHeading}>Camp Secretariat Desk</Text>
            <View style={styles.bulletRow}>
              <User size={14} color={Palette.slate500} style={styles.bulletIcon} />
              <Text style={styles.bulletText}>{event.contactPersonName}</Text>
            </View>
            <View style={styles.bulletRow}>
              <Phone size={14} color={Palette.slate500} style={styles.bulletIcon} />
              <Text style={styles.bulletText}>{event.contactPersonPhone}</Text>
            </View>
          </CardBody>
        </Card>

        {/* Action Panel */}
        <View style={styles.actionPanel}>
          {isRegistrationOpen ? (
            <Button
              label="Register Troop Contingent"
              onPress={onOpenRegistration}
              variant="primary"
              leftIcon={<UserPlus size={18} color={Palette.white} />}
              style={styles.mainActionBtn}
            />
          ) : null}

          <Button
            label="Camp Muster Roll & Check-in"
            onPress={onOpenMusterRoll}
            variant={isRegistrationOpen ? 'outline' : 'primary'}
            leftIcon={<Users size={18} color={isRegistrationOpen ? Palette.navy800 : Palette.white} />}
            style={styles.mainActionBtn}
          />

          <Button
            label="Offline Registration Drafts"
            onPress={onOpenOfflineDrafts}
            variant="outline"
            leftIcon={<Tent size={16} color={Palette.slate700} />}
            style={styles.mainActionBtn}
          />
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.slate50,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Palette.white,
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate200,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TouchTarget.minHeight,
    paddingRight: Spacing.sm,
  },
  backBtnPressed: {
    opacity: 0.7,
  },
  backBtnText: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
    marginLeft: Spacing.xs,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  heroCard: {
    backgroundColor: Palette.white,
    marginBottom: Spacing.md,
  },
  heroCardBody: {
    padding: Spacing.lg,
  },
  levelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  refTag: {
    fontSize: 10,
    fontFamily: 'monospace',
    color: Palette.slate500,
  },
  heroTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    marginVertical: 4,
    lineHeight: 24,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: Spacing.sm,
  },
  infoIcon: {
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  infoCol: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 10,
    color: Palette.slate400,
    textTransform: 'uppercase',
  },
  infoVal: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate800,
    marginTop: 1,
  },
  capacityBox: {
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
    marginTop: Spacing.md,
  },
  capacityHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  capacityLabel: {
    fontSize: 11,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate700,
  },
  capacityValue: {
    fontSize: 11,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.green700,
  },
  progressTrack: {
    height: 6,
    backgroundColor: Palette.slate200,
    borderRadius: BorderRadius.full,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Palette.green700,
    borderRadius: BorderRadius.full,
  },
  closingDateText: {
    fontSize: 10,
    color: Palette.slate500,
  },
  mockBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Palette.slate100,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  mockBannerIcon: {
    marginRight: Spacing.xs,
    marginTop: 2,
  },
  mockBannerTextCol: {
    flex: 1,
  },
  mockBannerTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate700,
    marginBottom: 2,
  },
  mockBannerDesc: {
    fontSize: 10,
    color: Palette.slate600,
    lineHeight: 14,
  },
  sectionCard: {
    backgroundColor: Palette.white,
    marginBottom: Spacing.md,
  },
  sectionCardBody: {
    padding: Spacing.lg,
  },
  sectionHeading: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
  },
  bodyDescription: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate700,
    lineHeight: 18,
  },
  feeBox: {
    backgroundColor: Palette.green50,
    padding: Spacing.sm,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: Palette.green700,
  },
  feeLabel: {
    fontSize: 10,
    color: Palette.slate500,
    textTransform: 'uppercase',
  },
  feeValue: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.green800,
    marginTop: 1,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.xs,
  },
  bulletIcon: {
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  bulletText: {
    flex: 1,
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate700,
    lineHeight: 16,
  },
  eligibleSectionsRow: {
    marginTop: Spacing.sm,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Palette.slate100,
  },
  subhead: {
    fontSize: 11,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate600,
    marginBottom: 4,
  },
  sectionsPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  sectionPill: {
    backgroundColor: Palette.navy50,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Palette.navy100,
  },
  sectionPillText: {
    fontSize: 10,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
  },
  criteriaDisclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Palette.amber50,
    borderRadius: BorderRadius.sm,
    padding: Spacing.xs,
    marginTop: Spacing.sm,
  },
  discIcon: {
    marginRight: 4,
    marginTop: 2,
  },
  criteriaDisclaimerText: {
    flex: 1,
    fontSize: 10,
    color: Palette.amber700,
    lineHeight: 13,
  },
  gearSection: {
    marginTop: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Palette.slate100,
  },
  circularHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  circularIcon: {
    marginRight: Spacing.xs,
  },
  circularSummaryText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    lineHeight: 16,
    marginBottom: Spacing.md,
  },
  circularDownloadBtn: {
    alignSelf: 'flex-start',
  },
  actionPanel: {
    marginTop: Spacing.sm,
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  mainActionBtn: {
    width: '100%',
  },
});
