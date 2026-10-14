import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Building2,
  Calendar,
  ChevronRight,
  FileText,
  MapPin,
  Tent,
  Users,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Card, CardBody, CardFooter, StatusBadge } from '@/components/ui';
import { CampEvent } from '@/services/types';

interface EventCardProps {
  event: CampEvent;
  onPress: (eventId: string) => void;
  onViewCircular?: (event: CampEvent) => void;
}

export const EventCard: React.FC<EventCardProps> = ({
  event,
  onPress,
  onViewCircular,
}) => {
  const getStatusVariant = (status: CampEvent['status']) => {
    switch (status) {
      case 'registration_open':
        return 'success';
      case 'upcoming':
        return 'info';
      case 'completed':
        return 'neutral';
      case 'registration_closed':
      default:
        return 'warning';
    }
  };

  const getLevelVariant = (level: CampEvent['level']) => {
    switch (level) {
      case 'state':
        return 'warning';
      case 'district':
        return 'info';
      case 'unit':
      default:
        return 'neutral';
    }
  };

  return (
    <Card style={styles.card}>
      <CardBody style={styles.cardBody}>
        <Pressable
          onPress={() => onPress(event.id)}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel={`${event.title}, ${event.levelDisplay}, Status: ${event.statusDisplay ?? event.status}`}
          style={({ pressed }) => [styles.touchable, pressed && styles.pressed]}>
          {/* Level and Status Row */}
          <View style={styles.topRow}>
            <View style={styles.tagGroup}>
              <StatusBadge
                label={event.levelDisplay}
                variant={getLevelVariant(event.level)}
                size="sm"
              />
              {event.categoryDisplay ? (
                <View style={styles.categoryBadge}>
                  <Text style={styles.categoryBadgeText}>{event.categoryDisplay}</Text>
                </View>
              ) : null}
            </View>

            <StatusBadge
              label={event.statusDisplay ?? (event.status === 'registration_open' ? 'Open' : event.status)}
              variant={getStatusVariant(event.status)}
              size="sm"
            />
          </View>

          {/* Event Title */}
          <Text style={styles.title} numberOfLines={2}>
            {event.title}
          </Text>

          {/* Dates & Location */}
          <View style={styles.metaRow}>
            <Calendar size={14} color={Palette.slate500} style={styles.metaIcon} />
            <Text style={styles.metaText}>{event.dateRangeDisplay}</Text>
          </View>

          <View style={styles.metaRow}>
            <MapPin size={14} color={Palette.slate500} style={styles.metaIcon} />
            <Text style={styles.metaText} numberOfLines={1}>
              {event.location}
            </Text>
          </View>

          {/* Organizer */}
          {event.organizer ? (
            <View style={styles.metaRow}>
              <Building2 size={14} color={Palette.slate500} style={styles.metaIcon} />
              <Text style={styles.metaText} numberOfLines={1}>
                {event.organizer}
              </Text>
            </View>
          ) : null}

          {/* Capacity and Berths */}
          {event.seatsRemaining > 0 && !event.isPastEvent ? (
            <View style={styles.seatsRow}>
              <Users size={14} color={Palette.green700} style={styles.seatsIcon} />
              <Text style={styles.seatsText}>
                {event.seatsRemaining} unit seat{event.seatsRemaining === 1 ? '' : 's'} remaining
                {event.totalCapacity ? ` of ${event.totalCapacity}` : ''}
              </Text>
            </View>
          ) : null}

          <View style={styles.detailActionRow}>
            <Text style={styles.detailActionText}>Event Details & Contingent Registration</Text>
            <ChevronRight size={16} color={Palette.navy800} />
          </View>
        </Pressable>
      </CardBody>

      {/* Footer with Circular ref & Action */}
      <CardFooter style={styles.cardFooter}>
        <View style={styles.circularCol}>
          {event.circularRef ? (
            <Text style={styles.circularRefText}>Ref: {event.circularRef}</Text>
          ) : (
            <Text style={styles.feeText}>{event.feeDisplay ?? 'Camp Event'}</Text>
          )}
        </View>

        {onViewCircular ? (
          <Pressable
            onPress={() => onViewCircular(event)}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel={`View circular for ${event.title}`}
            style={({ pressed }) => [styles.circularBtn, pressed && styles.circularBtnPressed]}>
            <FileText size={13} color={Palette.navy800} style={styles.circularBtnIcon} />
            <Text style={styles.circularBtnText}>Circular</Text>
          </Pressable>
        ) : null}
      </CardFooter>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.white,
    marginBottom: Spacing.md,
  },
  cardBody: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  touchable: {
    padding: Spacing.md,
  },
  pressed: {
    backgroundColor: Palette.slate50,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  tagGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  categoryBadge: {
    backgroundColor: Palette.slate100,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  categoryBadgeText: {
    fontSize: 10,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate700,
  },
  title: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    marginVertical: 4,
    lineHeight: 22,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  metaIcon: {
    marginRight: Spacing.xs,
  },
  metaText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    flex: 1,
  },
  seatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.green50,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.sm,
    alignSelf: 'flex-start',
  },
  seatsIcon: {
    marginRight: 4,
  },
  seatsText: {
    fontSize: 11,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.green700,
  },
  detailActionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: Spacing.sm,
    paddingTop: 4,
  },
  detailActionText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
    marginRight: 2,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Palette.slate50,
    borderTopWidth: 1,
    borderTopColor: Palette.slate100,
  },
  circularCol: {
    flex: 1,
  },
  circularRefText: {
    fontSize: 10,
    fontFamily: 'monospace',
    color: Palette.slate500,
  },
  feeText: {
    fontSize: 11,
    color: Palette.slate600,
  },
  circularBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.slate200,
    minHeight: TouchTarget.minHeight - 12,
  },
  circularBtnPressed: {
    backgroundColor: Palette.slate100,
  },
  circularBtnIcon: {
    marginRight: 4,
  },
  circularBtnText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
  },
});
