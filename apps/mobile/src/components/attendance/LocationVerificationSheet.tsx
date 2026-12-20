import React, { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Compass,
  MapPin,
  RefreshCw,
  Settings,
  ShieldAlert,
  XCircle,
} from 'lucide-react-native';
import * as Location from 'expo-location';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Button, Card, CardBody, CardFooter, StatusBadge } from '@/components/ui';
import { AttendanceSession, GeofenceValidationResult, LocationEvidence } from '@/services/types';
import { attendanceService } from '@/services/attendanceService';
import { formatAccuracy } from '@/utils/geo';

export type VerificationState =
  | 'idle'
  | 'capturing'
  | 'permission_denied'
  | 'location_unavailable'
  | 'verified';

interface LocationVerificationSheetProps {
  session: AttendanceSession;
  /** evidence/validation are null when the roll goes ahead without a location (warn mode only). */
  onVerificationComplete: (
    evidence: LocationEvidence | null,
    validation: GeofenceValidationResult | null,
  ) => void;
  onCancel: () => void;
  /** What the geofence is centred on, in words; default "school". */
  placeWord?: string;
  /** Label of the button after a successful check; default "Continue to the Roll". */
  continueLabel?: string;
}

/**
 * Reads the phone's location ONCE (foreground only) and shows a preview of
 * the geofence check. The server repeats the check and decides; this
 * screen only lets the leader see where they stand before marking the roll.
 */
export const LocationVerificationSheet: React.FC<LocationVerificationSheetProps> = ({
  session,
  onVerificationComplete,
  onCancel,
  placeWord = 'school',
  continueLabel = 'Continue to the Roll',
}) => {
  const [state, setState] = useState<VerificationState>('idle');
  const [evidence, setEvidence] = useState<LocationEvidence | null>(null);
  const [validation, setValidation] = useState<GeofenceValidationResult | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const warnMode = session.geofenceMode === 'warn';

  const showResult = (coords: LocationEvidence) => {
    setEvidence(coords);
    setValidation(attendanceService.previewGeofence(coords, session));
    setState('verified');
  };

  const handleRequestAndCapture = async () => {
    setState('capturing');
    setErrorMessage('');
    try {
      let { status } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted') {
        status = (await Location.requestForegroundPermissionsAsync()).status;
      }
      if (status !== 'granted') {
        setState('permission_denied');
        return;
      }
      if (!(await Location.hasServicesEnabledAsync())) {
        setState('location_unavailable');
        setErrorMessage('Location is turned off on this phone. Turn it on in Settings and try again.');
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      showResult({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy ?? 100,
        altitude: position.coords.altitude,
        timestamp: position.timestamp,
        mocked: position.mocked ?? false,
      });
    } catch {
      setState('location_unavailable');
      setErrorMessage('Could not get a location fix. Move to an open area and try again.');
    }
  };

  /** Development builds only: a fixed test location, sent to the server marked as mocked. */
  const applyDevLocation = (metresNorth: number) => {
    showResult({
      latitude: session.latitude + metresNorth / 111_320,
      longitude: session.longitude,
      accuracy: 5,
      timestamp: Date.now(),
      mocked: true,
    });
  };

  const devButtons =
    __DEV__ && session.isGeofenceActive ? (
      <View style={styles.testOutToggleRow}>
        <Pressable onPress={() => applyDevLocation(15)} style={styles.testOutBtn}>
          <Text style={styles.testOutText}>Development only: use a test location at the {placeWord}</Text>
        </Pressable>
        <Pressable onPress={() => applyDevLocation(1000)} style={styles.testOutBtn}>
          <Text style={styles.testOutText}>Development only: use a test location 1 km away</Text>
        </Pressable>
      </View>
    ) : null;

  const continueWithoutLocation = warnMode ? (
    <Button
      label="Continue without location (will be flagged)"
      onPress={() => onVerificationComplete(null, null)}
      variant="ghost"
      size="sm"
      style={styles.mockTestBtn}
    />
  ) : (
    <Text style={styles.sheetDesc}>HSGA policy requires a location to accept the roll.</Text>
  );

  const canProceed =
    validation !== null && (validation.isWithinGeofence || !session.isGeofenceActive || warnMode);

  return (
    <Card style={styles.card}>
      <CardBody style={styles.cardBody}>
        {state === 'idle' ? (
          <View>
            <View style={styles.stateIconCircle}>
              <Compass size={28} color={Palette.navy800} />
            </View>
            <Text style={styles.sheetTitle}>Check your location</Text>
            <Text style={styles.sheetDesc}>
              Your phone’s location is read once and sent with the roll, to confirm it was taken at{' '}
              <Text style={styles.bold}>{session.geofenceLocationName}</Text>. It is not tracked in the background.
            </Text>
            <View style={styles.boundaryInfoCard}>
              <MapPin size={16} color={Palette.green700} style={styles.boundaryIcon} />
              <View style={styles.boundaryTextContainer}>
                <Text style={styles.boundaryTarget}>{session.geofenceLocationName}</Text>
                <Text style={styles.boundaryCoords}>
                  {session.isGeofenceActive
                    ? `Within ${session.geofenceRadiusMetres} m of the ${placeWord}`
                    : 'School location not approved yet'}
                </Text>
              </View>
            </View>
            <View style={styles.buttonStack}>
              <Button
                label="Get My Location"
                onPress={() => void handleRequestAndCapture()}
                variant="primary"
                size="md"
                leftIcon={<Compass size={18} color={Palette.white} />}
              />
            </View>
            {devButtons}
          </View>
        ) : null}

        {state === 'capturing' ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={Palette.navy800} />
            <Text style={styles.capturingTitle}>Getting your location…</Text>
            <Text style={styles.capturingDesc}>This can take a few seconds outdoors, longer indoors.</Text>
          </View>
        ) : null}

        {state === 'permission_denied' ? (
          <View>
            <View style={[styles.stateIconCircle, styles.stateIconDenied]}>
              <ShieldAlert size={28} color={Palette.dangerText} />
            </View>
            <Text style={styles.sheetTitle}>Location permission needed</Text>
            <Text style={styles.sheetDesc}>
              Allow this app to use your location while it is open. It is only read when you take the roll.
            </Text>
            <View style={styles.buttonStack}>
              <Button
                label="Try Again"
                onPress={() => void handleRequestAndCapture()}
                variant="primary"
                size="md"
                leftIcon={<RefreshCw size={16} color={Palette.white} />}
              />
              <Button
                label="Open Settings"
                onPress={() => void Linking.openSettings()}
                variant="outline"
                size="sm"
                leftIcon={<Settings size={16} color={Palette.slate700} />}
                style={styles.mockTestBtn}
              />
              {continueWithoutLocation}
            </View>
            {devButtons}
          </View>
        ) : null}

        {state === 'location_unavailable' ? (
          <View>
            <View style={[styles.stateIconCircle, styles.stateIconUnavailable]}>
              <AlertCircle size={28} color={Palette.amber600} />
            </View>
            <Text style={styles.sheetTitle}>No location</Text>
            <Text style={styles.sheetDesc}>{errorMessage}</Text>
            <View style={styles.buttonStack}>
              <Button
                label="Try Again"
                onPress={() => void handleRequestAndCapture()}
                variant="primary"
                size="md"
                leftIcon={<RefreshCw size={16} color={Palette.white} />}
              />
              {continueWithoutLocation}
            </View>
            {devButtons}
          </View>
        ) : null}

        {state === 'verified' && evidence && validation ? (
          <View>
            <View
              style={[
                styles.stateIconCircle,
                validation.isWithinGeofence ? styles.stateIconSuccess : styles.stateIconDenied,
              ]}>
              {validation.isWithinGeofence ? (
                <CheckCircle2 size={28} color={Palette.green700} />
              ) : (
                <XCircle size={28} color={Palette.dangerText} />
              )}
            </View>

            <View style={styles.verdictRow}>
              <Text style={styles.sheetTitle}>
                {!session.isGeofenceActive
                  ? 'Location recorded'
                  : validation.isWithinGeofence
                    ? `At the ${placeWord}`
                    : `Outside the ${placeWord} area`}
              </Text>
              {session.isGeofenceActive ? (
                <StatusBadge
                  label={validation.isWithinGeofence ? 'Inside' : 'Outside'}
                  variant={validation.isWithinGeofence ? 'success' : 'danger'}
                  size="sm"
                />
              ) : null}
            </View>

            <Text style={styles.sheetDesc}>{validation.statusMessage}</Text>

            <View style={styles.evidenceCard}>
              <Text style={styles.evidenceTitle}>Location sent with the roll</Text>
              <View style={styles.evidenceRow}>
                <Text style={styles.evidenceKey}>Accuracy:</Text>
                <Text style={styles.evidenceVal}>{formatAccuracy(evidence.accuracy).label}</Text>
              </View>
              {session.isGeofenceActive ? (
                <View style={styles.evidenceRow}>
                  <Text style={styles.evidenceKey}>Distance:</Text>
                  <Text
                    style={[styles.evidenceVal, validation.isWithinGeofence ? styles.greenVal : styles.redVal]}>
                    about {Math.round(validation.calculatedDistanceMetres)} m (limit {validation.geofenceRadiusMetres} m)
                  </Text>
                </View>
              ) : null}
              <View style={styles.evidenceRow}>
                <Text style={styles.evidenceKey}>Time:</Text>
                <Text style={styles.evidenceVal}>{validation.fixTimestamp}</Text>
              </View>
              {evidence.mocked ? (
                <View style={styles.evidenceRow}>
                  <Text style={styles.evidenceKey}>Note:</Text>
                  <Text style={[styles.evidenceVal, styles.redVal]}>Test location (recorded as mocked)</Text>
                </View>
              ) : null}
            </View>

            <View style={styles.buttonStack}>
              {canProceed ? (
                <Button
                  label={
                    validation.isWithinGeofence || !session.isGeofenceActive
                      ? continueLabel
                      : 'Continue Anyway (will be flagged)'
                  }
                  onPress={() => onVerificationComplete(evidence, validation)}
                  variant="primary"
                  size="lg"
                  rightIcon={<ArrowRight size={18} color={Palette.white} />}
                />
              ) : null}
              {!validation.isWithinGeofence && session.isGeofenceActive ? (
                <Button
                  label="Check Location Again"
                  onPress={() => void handleRequestAndCapture()}
                  variant={canProceed ? 'outline' : 'primary'}
                  size="md"
                  leftIcon={
                    <RefreshCw size={16} color={canProceed ? Palette.slate700 : Palette.white} />
                  }
                  style={styles.mockTestBtn}
                />
              ) : null}
            </View>
          </View>
        ) : null}
      </CardBody>

      <CardFooter style={styles.cardFooter}>
        <Pressable onPress={onCancel} style={styles.cancelBtn}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      </CardFooter>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.white,
    marginBottom: Spacing.lg,
  },
  cardBody: {
    padding: Spacing.lg,
  },
  stateIconCircle: {
    width: 52,
    height: 52,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.navy50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  stateIconDenied: {
    backgroundColor: Palette.dangerBg,
  },
  stateIconUnavailable: {
    backgroundColor: Palette.amber50,
  },
  stateIconSuccess: {
    backgroundColor: Palette.green50,
  },
  verdictRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  sheetTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    marginBottom: Spacing.xs,
  },
  sheetDesc: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.slate600,
    lineHeight: Typography.lineHeights.sm,
    marginBottom: Spacing.md,
  },
  bold: {
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate900,
  },
  boundaryInfoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.slate50,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
    marginBottom: Spacing.lg,
  },
  boundaryIcon: {
    marginRight: Spacing.sm,
  },
  boundaryTextContainer: {
    flex: 1,
  },
  boundaryTarget: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    fontWeight: Typography.fontWeights.medium,
  },
  boundaryCoords: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate800,
    marginTop: 1,
  },
  buttonStack: {
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  mockTestBtn: {
    width: '100%',
  },
  centerState: {
    paddingVertical: Spacing.xl,
    alignItems: 'center',
  },
  capturingTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  capturingDesc: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    textAlign: 'center',
    lineHeight: 16,
    maxWidth: 280,
  },
  evidenceCard: {
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
    padding: Spacing.md,
    marginVertical: Spacing.md,
  },
  evidenceTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
  },
  evidenceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  evidenceKey: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
  },
  evidenceVal: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate800,
  },
  greenVal: {
    color: Palette.green700,
  },
  redVal: {
    color: Palette.dangerText,
  },
  testOutToggleRow: {
    alignItems: 'center',
    marginVertical: Spacing.xs,
  },
  testOutBtn: {
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.sm,
  },
  testOutText: {
    fontSize: 11,
    color: Palette.amber700,
    textDecorationLine: 'underline',
  },
  cardFooter: {
    borderTopWidth: 1,
    borderTopColor: Palette.slate100,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  cancelBtn: {
    padding: Spacing.xs,
  },
  cancelText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    fontWeight: Typography.fontWeights.medium,
  },
});
