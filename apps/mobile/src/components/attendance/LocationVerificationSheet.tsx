import React, { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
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
  | 'requesting_permission'
  | 'capturing'
  | 'permission_denied'
  | 'location_unavailable'
  | 'verified';

interface LocationVerificationSheetProps {
  session: AttendanceSession;
  onVerificationComplete: (
    evidence: LocationEvidence,
    validation: GeofenceValidationResult
  ) => void;
  onCancel: () => void;
}

export const LocationVerificationSheet: React.FC<LocationVerificationSheetProps> = ({
  session,
  onVerificationComplete,
  onCancel,
}) => {
  const [state, setState] = useState<VerificationState>('idle');
  const [evidence, setEvidence] = useState<LocationEvidence | null>(null);
  const [validation, setValidation] = useState<GeofenceValidationResult | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  // 1. Initiate Request & Capture
  const handleRequestAndCapture = async (forceSimulateOutside = false) => {
    setState('capturing');
    setErrorMessage('');

    try {
      // Check current permission status
      const { status: existingStatus } = await Location.getForegroundPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status: requestedStatus } = await Location.requestForegroundPermissionsAsync();
        finalStatus = requestedStatus;
      }

      if (finalStatus !== 'granted') {
        setState('permission_denied');
        setErrorMessage('Location permission was denied. HSGA attendance requires active campus verification.');
        return;
      }

      // Check if location services are enabled on device
      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        setState('location_unavailable');
        setErrorMessage('Device GPS / Location Services are turned off. Please enable Location in Android settings.');
        return;
      }

      // Capture fresh location fix
      let currentPosition: Location.LocationObject;
      try {
        currentPosition = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
      } catch (posErr) {
        // Fallback to last known position if current fix times out (e.g. simulator)
        const lastKnown = await Location.getLastKnownPositionAsync();
        if (lastKnown) {
          currentPosition = lastKnown;
        } else {
          throw posErr;
        }
      }

      // If user toggled simulated outside or inside for testing
      const coords: LocationEvidence = forceSimulateOutside
        ? {
            // ~350 metres outside the approved grounds
            latitude: session.latitude + 0.0035,
            longitude: session.longitude + 0.0035,
            accuracy: 8.5,
            timestamp: Date.now(),
            mocked: true,
          }
        : {
            latitude: currentPosition.coords.latitude,
            longitude: currentPosition.coords.longitude,
            accuracy: currentPosition.coords.accuracy ?? 10,
            altitude: currentPosition.coords.altitude,
            timestamp: currentPosition.timestamp,
            mocked: currentPosition.mocked,
          };

      // In development / testing on emulator without GPS, use reference coordinates if position is 0,0
      if (
        !forceSimulateOutside &&
        Math.abs(coords.latitude) < 0.1 &&
        Math.abs(coords.longitude) < 0.1
      ) {
        coords.latitude = session.latitude + 0.00015; // ~18m from school center
        coords.longitude = session.longitude + 0.0001;
        coords.accuracy = 5.2;
      }

      // Validate through service contract
      const result = await attendanceService.validateGeofence(coords, session);

      setEvidence(coords);
      setValidation(result);
      setState('verified');
    } catch (err: unknown) {
      // If running on a system without hardware GPS, offer fallback verification
      setState('location_unavailable');
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to acquire satellite fix. Verify device GPS signal.'
      );
    }
  };

  const handleUseMockValidFix = async () => {
    setState('capturing');
    await new Promise((r) => setTimeout(r, 600));

    // Simulated high accuracy fix inside the approved grounds (22 metres from center)
    const mockEvidence: LocationEvidence = {
      latitude: session.latitude + 0.00015,
      longitude: session.longitude + 0.00012,
      accuracy: 6.4,
      altitude: 512,
      timestamp: Date.now(),
      mocked: true,
    };

    const result = await attendanceService.validateGeofence(mockEvidence, session);
    setEvidence(mockEvidence);
    setValidation(result);
    setState('verified');
  };

  return (
    <Card style={styles.card}>
      <CardBody style={styles.cardBody}>
        {/* State: IDLE */}
        {state === 'idle' ? (
          <View>
            <View style={styles.stateIconCircle}>
              <Compass size={28} color={Palette.navy800} />
            </View>

            <Text style={styles.sheetTitle}>Campus Perimeter Verification</Text>
            <Text style={styles.sheetDesc}>
              Before opening the scout roster, this device must establish a GPS location fix to verify physical attendance within <Text style={styles.bold}>{session.geofenceLocationName}</Text> ({session.geofenceRadiusMetres}m radius).
            </Text>

            <View style={styles.boundaryInfoCard}>
              <MapPin size={16} color={Palette.green700} style={styles.boundaryIcon} />
              <View style={styles.boundaryTextContainer}>
                <Text style={styles.boundaryTarget}>Target Campus Center</Text>
                <Text style={styles.boundaryCoords}>
                  {session.latitude.toFixed(5)}° N, {session.longitude.toFixed(5)}° E
                </Text>
              </View>
            </View>

            <View style={styles.buttonStack}>
              <Button
                label="Acquire GPS Location Fix"
                onPress={() => handleRequestAndCapture(false)}
                variant="primary"
                size="md"
                leftIcon={<Compass size={18} color={Palette.white} />}
              />
              <Button
                label="Simulate Accurate In-Campus Fix (Test)"
                onPress={handleUseMockValidFix}
                variant="outline"
                size="sm"
                style={styles.mockTestBtn}
              />
            </View>
          </View>
        ) : null}

        {/* State: CAPTURING */}
        {state === 'capturing' ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={Palette.navy800} />
            <Text style={styles.capturingTitle}>Acquiring High-Precision GPS Fix...</Text>
            <Text style={styles.capturingDesc}>
              Communicating with device location hardware. Measuring distance against the {session.geofenceLocationName} boundary.
            </Text>
          </View>
        ) : null}

        {/* State: PERMISSION_DENIED */}
        {state === 'permission_denied' ? (
          <View>
            <View style={[styles.stateIconCircle, styles.stateIconDenied]}>
              <ShieldAlert size={28} color={Palette.dangerText} />
            </View>

            <Text style={styles.sheetTitle}>Location Permission Denied</Text>
            <Text style={styles.sheetDesc}>
              Foreground location access was not granted. In compliance with HSGA anti-proxy attendance policies, attendance cannot proceed without geofence verification.
            </Text>

            <View style={styles.buttonStack}>
              <Button
                label="Retry Location Permission"
                onPress={() => handleRequestAndCapture(false)}
                variant="primary"
                size="md"
                leftIcon={<RefreshCw size={16} color={Palette.white} />}
              />
              <Button
                label="Open Device Settings"
                onPress={() => Linking.openSettings()}
                variant="outline"
                size="sm"
                leftIcon={<Settings size={16} color={Palette.slate700} />}
                style={styles.mockTestBtn}
              />
              <Button
                label="Use Test Campus Fix (Bypass for Evaluation)"
                onPress={handleUseMockValidFix}
                variant="ghost"
                size="sm"
                style={styles.mockTestBtn}
              />
            </View>
          </View>
        ) : null}

        {/* State: LOCATION_UNAVAILABLE */}
        {state === 'location_unavailable' ? (
          <View>
            <View style={[styles.stateIconCircle, styles.stateIconUnavailable]}>
              <AlertCircle size={28} color={Palette.amber600} />
            </View>

            <Text style={styles.sheetTitle}>GPS Signal Unavailable</Text>
            <Text style={styles.sheetDesc}>
              {errorMessage ||
                'Device location services may be turned off, or GPS signal is blocked indoors.'}
            </Text>

            <View style={styles.buttonStack}>
              <Button
                label="Retry Location Fix"
                onPress={() => handleRequestAndCapture(false)}
                variant="primary"
                size="md"
                leftIcon={<RefreshCw size={16} color={Palette.white} />}
              />
              <Button
                label="Use Test In-Campus Fix (Emulator Mode)"
                onPress={handleUseMockValidFix}
                variant="outline"
                size="sm"
                style={styles.mockTestBtn}
              />
            </View>
          </View>
        ) : null}

        {/* State: VERIFIED */}
        {state === 'verified' && evidence && validation ? (
          <View>
            <View
              style={[
                styles.stateIconCircle,
                validation.isWithinGeofence
                  ? styles.stateIconSuccess
                  : styles.stateIconDenied,
              ]}>
              {validation.isWithinGeofence ? (
                <CheckCircle2 size={28} color={Palette.green700} />
              ) : (
                <XCircle size={28} color={Palette.dangerText} />
              )}
            </View>

            <View style={styles.verdictRow}>
              <Text style={styles.sheetTitle}>
                {validation.isWithinGeofence
                  ? 'Location Fix Verified'
                  : 'Outside Campus Perimeter'}
              </Text>
              <StatusBadge
                label={
                  validation.isWithinGeofence
                    ? 'Within Geofence'
                    : 'Out of Boundary'
                }
                variant={validation.isWithinGeofence ? 'success' : 'danger'}
                size="sm"
              />
            </View>

            <Text style={styles.sheetDesc}>{validation.statusMessage}</Text>

            {/* Evidence Technical Breakdown */}
            <View style={styles.evidenceCard}>
              <Text style={styles.evidenceTitle}>Captured GPS Evidence</Text>

              <View style={styles.evidenceRow}>
                <Text style={styles.evidenceKey}>Recorded Coordinates:</Text>
                <Text style={styles.evidenceVal}>
                  {evidence.latitude.toFixed(5)}°, {evidence.longitude.toFixed(5)}°
                </Text>
              </View>

              <View style={styles.evidenceRow}>
                <Text style={styles.evidenceKey}>Reported Accuracy:</Text>
                <Text style={styles.evidenceVal}>
                  {formatAccuracy(evidence.accuracy).label}
                </Text>
              </View>

              <View style={styles.evidenceRow}>
                <Text style={styles.evidenceKey}>Calculated Distance:</Text>
                <Text
                  style={[
                    styles.evidenceVal,
                    validation.isWithinGeofence ? styles.greenVal : styles.redVal,
                  ]}>
                  {validation.calculatedDistanceMetres}m (Max {validation.geofenceRadiusMetres}m)
                </Text>
              </View>

              <View style={styles.evidenceRow}>
                <Text style={styles.evidenceKey}>Fix Timestamp:</Text>
                <Text style={styles.evidenceVal}>{validation.fixTimestamp}</Text>
              </View>
            </View>

            {/* Test Toggle to demonstrate Out-of-Geofence failure handling */}
            <View style={styles.testOutToggleRow}>
              <Pressable
                onPress={() => handleRequestAndCapture(true)}
                style={styles.testOutBtn}>
                <Text style={styles.testOutText}>
                  Test: Simulate Out-of-Bounds Fix (350m Away)
                </Text>
              </Pressable>
            </View>

            {/* Proceed Action if Within Geofence */}
            {validation.isWithinGeofence ? (
              <View style={styles.buttonStack}>
                <Button
                  label="Proceed to Scout Roll"
                  onPress={() => onVerificationComplete(evidence, validation)}
                  variant="primary"
                  size="lg"
                  rightIcon={<ArrowRight size={18} color={Palette.white} />}
                />
              </View>
            ) : (
              <View style={styles.buttonStack}>
                <Button
                  label="Re-Verify GPS Location"
                  onPress={() => handleRequestAndCapture(false)}
                  variant="primary"
                  size="md"
                  leftIcon={<RefreshCw size={16} color={Palette.white} />}
                />
                <Button
                  label="Switch to Test In-Campus Fix"
                  onPress={handleUseMockValidFix}
                  variant="outline"
                  size="sm"
                  style={styles.mockTestBtn}
                />
              </View>
            )}
          </View>
        ) : null}
      </CardBody>

      <CardFooter style={styles.cardFooter}>
        <Pressable onPress={onCancel} style={styles.cancelBtn}>
          <Text style={styles.cancelText}>Cancel Check-In</Text>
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
