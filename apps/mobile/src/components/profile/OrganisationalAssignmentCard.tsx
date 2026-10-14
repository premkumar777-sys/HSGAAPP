import React from 'react';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Building2,
  FileText,
  Globe,
  Mail,
  MapPin,
  Phone,
  Shield,
  UserCheck,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Card, CardBody, ListRow } from '@/components/ui';
import { UserProfile } from '@/services/types';

interface OrganisationalAssignmentCardProps {
  user: UserProfile;
}

export const OrganisationalAssignmentCard: React.FC<
  OrganisationalAssignmentCardProps
> = ({ user }) => {
  return (
    <Card style={styles.card}>
      <CardBody style={styles.cardBody}>
        {/* Institution / School */}
        <ListRow
          title={user.schoolName || 'Not Assigned'}
          subtitle="Assigned School / Institution"
          leading={<Building2 size={20} color={Palette.navy800} />}
        />

        {/* Registered Unit / Troop */}
        <ListRow
          title={user.unitName || 'Not Assigned'}
          subtitle="Registered Scout / Guide Unit"
          leading={<Shield size={20} color={Palette.green700} />}
        />

        {/* District Branch */}
        <ListRow
          title={user.districtName || 'Not Assigned'}
          subtitle="District Branch Jurisdiction"
          leading={<MapPin size={20} color={Palette.amber600} />}
        />

        {/* State Branch */}
        <ListRow
          title={user.stateBranch || 'Telangana State Branch'}
          subtitle="Hindustan Scouts & Guides Association"
          leading={<Globe size={20} color={Palette.navy700} />}
        />

        {/* Classification / Wing */}
        {user.classificationDisplay ? (
          <ListRow
            title={user.classificationDisplay}
            subtitle="Operational Wing Classification"
            leading={<UserCheck size={20} color={Palette.slate700} />}
          />
        ) : null}

        {/* Official Warrant Reference */}
        {user.warrantRef ? (
          <ListRow
            title={user.warrantRef}
            subtitle="State Warrant Authorization Ref"
            leading={<FileText size={20} color={Palette.navy800} />}
          />
        ) : null}

        {/* Contact Phone */}
        {user.phone ? (
          <ListRow
            title={user.phone}
            subtitle="Registered Mobile Contact"
            leading={<Phone size={20} color={Palette.slate600} />}
          />
        ) : null}

        {/* Contact Email */}
        {user.email ? (
          <ListRow
            title={user.email}
            subtitle="Official Electronic Mail"
            leading={<Mail size={20} color={Palette.slate600} />}
            isLast={true}
          />
        ) : null}
      </CardBody>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.white,
    borderColor: Palette.slate200,
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.md,
  },
  cardBody: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
});
