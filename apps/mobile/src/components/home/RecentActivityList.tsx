import React from 'react';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Award, BookCheck, ClipboardCheck, Megaphone } from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Card, CardBody, ListRow } from '@/components/ui';
import { ActivityItem } from '@/services/types';

interface RecentActivityListProps {
  activities: ActivityItem[];
}

export const RecentActivityList: React.FC<RecentActivityListProps> = ({ activities }) => {
  const getIconForType = (type: ActivityItem['type']) => {
    switch (type) {
      case 'attendance':
        return <ClipboardCheck size={16} color={Palette.navy800} />;
      case 'training':
        return <BookCheck size={16} color={Palette.green700} />;
      case 'badge':
        return <Award size={16} color={Palette.amber600} />;
      case 'announcement':
      default:
        return <Megaphone size={16} color={Palette.slate700} />;
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.sectionHeader}>Recent Unit Activity</Text>

      <Card style={styles.card}>
        <CardBody style={styles.cardBody}>
          {activities.map((item, index) => (
            <ListRow
              key={item.id}
              title={item.title}
              subtitle={item.subtitle}
              caption={item.timestampDisplay}
              isLast={index === activities.length - 1}
              leading={
                <View style={styles.iconCircle}>
                  {getIconForType(item.type)}
                </View>
              }
            />
          ))}
        </CardBody>
      </Card>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.xl,
    marginBottom: Spacing.xxxl,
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
  cardBody: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.sm,
    backgroundColor: Palette.slate100,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
