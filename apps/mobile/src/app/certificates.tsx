import React, { useEffect, useRef, useState } from 'react';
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
  CreditCard,
  FileQuestion,
  FilterX,
  Info,
  ShieldCheck,
} from 'lucide-react-native';
import { Stack, useLocalSearchParams } from 'expo-router';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { EmptyState, ErrorState, LoadingIndicator } from '@/components/ui';
import {
  CategoryFilterOption,
  CertificateCard,
  CertificateDetailModal,
  CertificateFilterBar,
  DigitalIdCardView,
  IdentitySelectorModal,
} from '@/components/certificates';
import {
  CertificateItem,
  DigitalIdentityCard,
} from '@/services/types';
import { certificateService } from '@/services/certificateService';
import { userService } from '@/services/userService';

type ActiveModuleTab = 'id_card' | 'wallet';

export default function CertificatesScreen() {
  const params = useLocalSearchParams<{
    memberId?: string;
    certId?: string;
    tab?: 'id_card' | 'wallet';
  }>();

  // Active top tab (Digital ID Card vs Certificate Wallet)
  const [activeTab, setActiveTab] = useState<ActiveModuleTab>(
    params.tab === 'wallet' ? 'wallet' : 'id_card'
  );

  // Identity state
  // The member whose ID card is shown: the route's memberId, otherwise the
  // signed-in user (resolved below). Never a hardcoded ID.
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(
    typeof params.memberId === 'string' ? params.memberId : null
  );
  const [idCard, setIdCard] = useState<DigitalIdentityCard | null>(null);
  const [availableIdentities, setAvailableIdentities] = useState<
    { id: string; name: string; role: string; memberId: string }[]
  >([]);
  const [loadingId, setLoadingId] = useState(true);
  const [idError, setIdError] = useState<string | null>(null);
  const [isIdentityModalOpen, setIsIdentityModalOpen] = useState(false);

  // Switch member and show the loading state for their ID card.
  const selectMember = (memberId: string) => {
    setSelectedMemberId(memberId);
    setLoadingId(true);
    setIdError(null);
  };

  // Certificate Wallet state
  const [certificates, setCertificates] = useState<CertificateItem[]>([]);
  const [loadingCerts, setLoadingCerts] = useState(true);
  const [certsError, setCertsError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilterOption>('all');
  const [selectedCert, setSelectedCert] = useState<CertificateItem | null>(null);
  const [isCertModalOpen, setIsCertModalOpen] = useState(false);

  // Sync route parameters (tab, memberId, certId) when they change. Adjusted
  // during render instead of in an effect.
  const routeTab = params.tab;
  const routeCertId = typeof params.certId === 'string' ? params.certId : null;
  const routeMemberId = typeof params.memberId === 'string' ? params.memberId : null;
  const routeKey = `${routeTab ?? ''}|${routeCertId ?? ''}|${routeMemberId ?? ''}`;
  const [prevRouteKey, setPrevRouteKey] = useState(routeKey);
  if (routeKey !== prevRouteKey) {
    setPrevRouteKey(routeKey);
    if (routeTab === 'wallet' || routeCertId) {
      setActiveTab('wallet');
    } else if (routeTab === 'id_card') {
      setActiveTab('id_card');
    }
    if (routeMemberId && routeMemberId !== selectedMemberId) {
      selectMember(routeMemberId);
    }
  }

  // Data loading below sets state only in promise callbacks and ignores
  // results from a stale run. Retry handlers bump the reload keys.
  const [idReloadKey, setIdReloadKey] = useState(0);
  const [certsReloadKey, setCertsReloadKey] = useState(0);
  const handledCertDeepLinkRef = useRef<string | null>(null);

  // Available identities for member switcher
  useEffect(() => {
    let active = true;
    certificateService
      .getAvailableIdentities()
      .then((ids) => {
        if (active) setAvailableIdentities(ids);
      })
      .catch(() => {
        // Handled silently
      });
    return () => {
      active = false;
    };
  }, []);

  // Default to the signed-in user's own card when no member was requested.
  useEffect(() => {
    if (selectedMemberId) return;
    let active = true;
    userService
      .getCurrentUser()
      .then((user) => {
        if (!active) return;
        if (user.memberId) {
          setSelectedMemberId((prev) => prev ?? user.memberId ?? null);
        } else {
          // Staff accounts have no Member ID until the Members module issues one.
          setIdError('No HSGA Member ID is linked to your account yet.');
          setLoadingId(false);
        }
      })
      .catch(() => {
        if (active) {
          setIdError('Unable to load digital identity card. Please retry.');
          setLoadingId(false);
        }
      });
    return () => {
      active = false;
    };
  }, [selectedMemberId]);

  // Digital ID card for the selected member
  useEffect(() => {
    if (!selectedMemberId) return;
    let active = true;
    certificateService
      .getDigitalIdCard(selectedMemberId)
      .then((data) => {
        if (!active) return;
        setIdCard(data);
        setIdError(null);
      })
      .catch(() => {
        if (active) setIdError('Unable to load digital identity card. Please retry.');
      })
      .finally(() => {
        if (active) setLoadingId(false);
      });
    return () => {
      active = false;
    };
  }, [selectedMemberId, idReloadKey]);

  // Certificate list (current list stays visible while filters refetch)
  useEffect(() => {
    let active = true;
    certificateService
      .getCertificates({
        category: categoryFilter,
        searchQuery: searchQuery.trim(),
      })
      .then((data) => {
        if (!active) return;
        setCertificates(data);
        setCertsError(null);

        // Deep link: auto-open the certId param once per distinct id.
        if (routeCertId && handledCertDeepLinkRef.current !== routeCertId) {
          const found = data.find((c) => c.id === routeCertId);
          if (found) {
            handledCertDeepLinkRef.current = routeCertId;
            setSelectedCert(found);
            setIsCertModalOpen(true);
          }
        }
      })
      .catch(() => {
        if (active) setCertsError('Unable to load certificate records. Please retry.');
      })
      .finally(() => {
        if (active) setLoadingCerts(false);
      });
    return () => {
      active = false;
    };
  }, [categoryFilter, searchQuery, routeCertId, certsReloadKey]);

  const loadDigitalId = () => {
    setLoadingId(true);
    setIdError(null);
    setIdReloadKey((k) => k + 1);
  };

  const loadCertificates = () => {
    setLoadingCerts(true);
    setCertsError(null);
    setCertsReloadKey((k) => k + 1);
  };

  // Handle Android hardware back navigation
  useEffect(() => {
    const onBackPress = () => {
      if (isCertModalOpen) {
        setIsCertModalOpen(false);
        setSelectedCert(null);
        return true;
      }
      if (isIdentityModalOpen) {
        setIsIdentityModalOpen(false);
        return true;
      }
      return false;
    };

    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [isCertModalOpen, isIdentityModalOpen]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
  };

  const handleOpenCertificate = (cert: CertificateItem) => {
    setSelectedCert(cert);
    setIsCertModalOpen(true);
  };

  const hasActiveFilters = searchQuery.trim() !== '' || categoryFilter !== 'all';

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen
        options={{
          headerTitle:
            activeTab === 'id_card'
              ? 'Digital Scout ID Card'
              : 'Certificate Wallet',
          headerShown: true,
        }}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Module Switcher Header: Digital ID vs Certificate Wallet */}
        <View style={styles.topTabContainer}>
          <Pressable
            style={[
              styles.topTabButton,
              activeTab === 'id_card' && styles.topTabButtonActive,
            ]}
            onPress={() => setActiveTab('id_card')}
            accessible={true}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'id_card' }}
            accessibilityLabel="Switch to Digital ID Card"
          >
            <CreditCard
              size={16}
              color={activeTab === 'id_card' ? Palette.white : Palette.slate700}
            />
            <Text
              style={[
                styles.topTabText,
                activeTab === 'id_card' && styles.topTabTextActive,
              ]}
            >
              Digital ID Card
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.topTabButton,
              activeTab === 'wallet' && styles.topTabButtonActive,
            ]}
            onPress={() => setActiveTab('wallet')}
            accessible={true}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'wallet' }}
            accessibilityLabel="Switch to Certificate Wallet"
          >
            <Award
              size={16}
              color={activeTab === 'wallet' ? Palette.white : Palette.slate700}
            />
            <Text
              style={[
                styles.topTabText,
                activeTab === 'wallet' && styles.topTabTextActive,
              ]}
            >
              Certificate Wallet ({certificates.length})
            </Text>
          </Pressable>
        </View>

        {/* Informational Verification Banner */}
        <View style={styles.infoBanner}>
          <ShieldCheck size={20} color={Palette.navy800} style={styles.bannerIcon} />
          <View style={styles.bannerTextContainer}>
            <Text style={styles.bannerTitle}>
              Tamper-Evident QR Verification System
            </Text>
            <Text style={styles.bannerDesc}>
              State Headquarters issues cryptographic digests for every member and certificate. QR verification validates credentials without transmitting sensitive personal records.
            </Text>
          </View>
        </View>

        {/* ------------------------------------------------------------------- */}
        {/* TAB 1: DIGITAL SCOUT/GUIDE IDENTITY CARD                            */}
        {/* ------------------------------------------------------------------- */}
        {activeTab === 'id_card' ? (
          <View>
            {loadingId ? (
              <View style={styles.centerBox}>
                <LoadingIndicator message="Loading official digital identity card..." />
              </View>
            ) : idError ? (
              <ErrorState
                title="Identity Unavailable"
                message={idError}
                onRetry={loadDigitalId}
              />
            ) : idCard ? (
              <DigitalIdCardView
                card={idCard}
                onChangeIdentity={() => setIsIdentityModalOpen(true)}
              />
            ) : null}
          </View>
        ) : (
          /* ------------------------------------------------------------------- */
          /* TAB 2: CERTIFICATE WALLET                                           */
          /* ------------------------------------------------------------------- */
          <View>
            {/* Filter Bar */}
            <CertificateFilterBar
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              categoryFilter={categoryFilter}
              onCategoryFilterChange={setCategoryFilter}
              totalFiltered={certificates.length}
              onResetFilters={hasActiveFilters ? handleResetFilters : undefined}
            />

            {/* Content List */}
            {loadingCerts ? (
              <View style={styles.centerBox}>
                <LoadingIndicator message="Loading issued certificates..." />
              </View>
            ) : certsError ? (
              <ErrorState
                title="Failed to Load Certificates"
                message={certsError}
                onRetry={loadCertificates}
              />
            ) : certificates.length === 0 ? (
              <EmptyState
                title={hasActiveFilters ? 'No Matching Certificates' : 'No Certificates Issued'}
                description={
                  hasActiveFilters
                    ? 'No certificate matches your search or category filter. Try clearing filters.'
                    : 'No proficiency or advancement certificates have been conferred for this criteria yet.'
                }
                icon={
                  hasActiveFilters ? (
                    <FilterX size={36} color={Palette.slate400} />
                  ) : (
                    <FileQuestion size={36} color={Palette.slate400} />
                  )
                }
                actionLabel={hasActiveFilters ? 'Reset Filters' : undefined}
                onAction={hasActiveFilters ? handleResetFilters : undefined}
              />
            ) : (
              <View style={styles.certsList}>
                {certificates.map((cert) => (
                  <CertificateCard
                    key={cert.id}
                    certificate={cert}
                    onPress={handleOpenCertificate}
                  />
                ))}
              </View>
            )}
          </View>
        )}

        {/* Prototype & State HQ Policy Disclaimer */}
        <View style={styles.prototypeDisclaimer}>
          <Info size={14} color={Palette.slate500} style={styles.disclaimerIcon} />
          <Text style={styles.disclaimerText}>
            Hindustan Scouts & Guides Association (HSGA) Telangana State Branch mobile prototype. Digital identity cards, certificate numbers, and QR hashes are simulated demonstration records. Official certificates are formally issued and stamped by the State Training Commissioner.
          </Text>
        </View>
      </ScrollView>

      {/* Certificate Detail Modal */}
      <CertificateDetailModal
        visible={isCertModalOpen}
        certificate={selectedCert}
        onClose={() => {
          setIsCertModalOpen(false);
          setSelectedCert(null);
        }}
      />

      {/* Member Identity Selector Modal */}
      <IdentitySelectorModal
        visible={isIdentityModalOpen}
        options={availableIdentities}
        selectedMemberId={selectedMemberId}
        onSelect={(memId) => selectMember(memId)}
        onClose={() => setIsIdentityModalOpen(false)}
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
    padding: Spacing.md,
    paddingBottom: Spacing.xxxl,
  },
  topTabContainer: {
    flexDirection: 'row',
    backgroundColor: Palette.slate200,
    borderRadius: BorderRadius.lg,
    padding: 3,
    marginBottom: Spacing.md,
  },
  topTabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    minHeight: TouchTarget.minHeight,
    gap: 6,
  },
  topTabButtonActive: {
    backgroundColor: Palette.navy800,
  },
  topTabText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate700,
  },
  topTabTextActive: {
    color: Palette.white,
    fontWeight: Typography.fontWeights.bold,
  },
  infoBanner: {
    flexDirection: 'row',
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.slate200,
    borderRadius: BorderRadius.lg,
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
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    marginBottom: 2,
  },
  bannerDesc: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    lineHeight: Typography.lineHeights.sm,
  },
  centerBox: {
    paddingVertical: Spacing.xxxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  certsList: {
    gap: Spacing.xs,
  },
  prototypeDisclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Palette.slate100,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginTop: Spacing.lg,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  disclaimerIcon: {
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  disclaimerText: {
    flex: 1,
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    lineHeight: Typography.lineHeights.sm,
  },
});
