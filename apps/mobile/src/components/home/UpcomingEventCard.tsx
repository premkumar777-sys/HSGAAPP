import React from 'react';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Calendar, MapPin, Tent } from 'lucide-react-native';
import { useRouter } from 'expo-router';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Button, Card, CardBody, CardFooter, StatusBadge } from '@/components/ui';
import { CampEvent } from '@/services/types';

interface UpcomingEventCardProps {
  event: CampEvent;
}

export const UpcomingEventCard: React.FC<UpcomingEventCardProps> = ({ event }) => {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <Text style={styles.sectionHeader}>Upcoming Camp & Event</Text>

      <Card style={styles.card}>
        <CardBody style={styles.body}>
          <View style={styles.topRow}>
            <View style={styles.levelTag}>
              <Tent size={14} color={Palette.green700} style={styles.levelIcon} />
              <Text style={styles.levelText}>{event.levelDisplay}</Text>
            </View>
            <StatusBadge label="Registration Open" variant="success" size="sm" />
          </View>

          <Text style={styles.title}>{event.title}</Text>

          <View style={styles.infoRow}>
            <Calendar size={14} color={Palette.slate500} style={styles.infoIcon} />
            <Text style={styles.infoText}>{event.dateRangeDisplay}</Text>
          </View>

          <View style={styles.infoRow}>
            <MapPin size={14} color={Palette.slate500} style={styles.infoIcon} />
            <Text style={styles.infoText} numberOfLines={1}>
              {event.location}
            </Text>
          </View>
        </CardBody>

        <CardFooter style={styles.footer}>
          <View style={styles.seatsInfo}>
            <Text style={styles.seatsValue}>{event.seatsRemaining}</Text>
            <Text style={styles.seatsLabel}>unit seats remaining</Text>
          </View>

          <Button
            label="View Circular"
            onPress={() =>
              router.push({
                pathname: '/camps-events',
                params: { eventId: event.id },
              })
            }
            variant="outline"
            size="sm"
          />
        </CardFooter>
      </Card>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.xl,
  },
  sectionHeader: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate500,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: Spacing.sm,
  },
  card: {
    backgroundColor: Palette.white,
  },
  body: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  levelTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.green50,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.xs,
    borderWidth: 1,
    borderColor: Palette.green100,
  },
  levelIcon: {
    marginRight: 4,
  },
  levelText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.green800,
    fontWeight: Typography.fontWeights.semibold,
  },
  title: {
    fontSize: Typography.fontSizes.md,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    marginVertical: Spacing.xs,
    lineHeight: Typography.lineHeights.md,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  infoIcon: {
    marginRight: Spacing.sm,
  },
  infoText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Palette.slate50,
  },
  seatsInfo: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  seatsValue: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    marginRight: 4,
  },
  seatsLabel: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
  },
});
