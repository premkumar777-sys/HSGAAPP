import React, { useCallback, useEffect, useState } from 'react';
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
  FileBadge,
  FileCheck,
  FileQuestion,
  FilterX,
  Info,
  QrCode,
  RefreshCw,
  Shield,
  ShieldCheck,
  Users,
} from 'lucide-react-native';
import { Stack, useLocalSearchParams } from 'expo-router';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Card, EmptyState, ErrorState, LoadingIndicator, StatusBadge } from '@/components/ui';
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
  const [selectedMemberId, setSelectedMemberId] = useState<string>(
    typeof params.memberId === 'string' ? params.memberId : 'HSGA-TG-SM-2024-089'
  );
  const [idCard, setIdCard] = useState<DigitalIdentityCard | null>(null);
  const [availableIdentities, setAvailableIdentities] = useState<
    { id: string; name: string; role: string; memberId: string }[]
  >([]);
  const [loadingId, setLoadingId] = useState(true);
  const [idError, setIdError] = useState<string | null>(null);
  const [isIdentityModalOpen, setIsIdentityModalOpen] = useState(false);

  // Certificate Wallet state
  const [certificates, setCertificates] = useState<CertificateItem[]>([]);
  const [loadingCerts, setLoadingCerts] = useState(true);
  const [certsError, setCertsError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilterOption>('all');
  const [selectedCert, setSelectedCert] = useState<CertificateItem | null>(null);
  const [isCertModalOpen, setIsCertModalOpen] = useState(false);

  // Load available identities for member switcher
  const loadIdentities = useCallback(async () => {
    try {
      const ids = await certificateService.getAvailableIdentities();
      setAvailableIdentities(ids);
    } catch {
      // Handled silently
    }
  }, []);

  // Load Digital ID Card for selected member
  const loadDigitalId = useCallback(async (memberId: string) => {
    setLoadingId(true);
    setIdError(null);
    try {
      const data = await certificateService.getDigitalIdCard(memberId);
      setIdCard(data);
    } catch {
      setIdError('Unable to load digital identity card. Please retry.');
    } finally {
      setLoadingId(false);
    }
  }, []);

  // Load certificates list
  const loadCertificates = useCallback(async () => {
    setLoadingCerts(true);
    setCertsError(null);
    try {
      const data = await certificateService.getCertificates({
        category: categoryFilter,
        searchQuery: searchQuery.trim(),
      });
      setCertificates(data);

      // If deep-linked certId is present, auto-open it
      if (params.certId && !selectedCert) {
        const found = data.find((c) => c.id === params.certId);
        if (found) {
          setSelectedCert(found);
          setIsCertModalOpen(true);
        }
      }
    } catch {
      setCertsError('Unable to load certificate records. Please retry.');
    } finally {
      setLoadingCerts(false);
    }
  }, [categoryFilter, searchQuery, params.certId, selectedCert]);

  // Initial load
  useEffect(() => {
    loadIdentities();
  }, [loadIdentities]);

  useEffect(() => {
    loadDigitalId(selectedMemberId);
  }, [selectedMemberId, loadDigitalId]);

  useEffect(() => {
    loadCertificates();
  }, [loadCertificates]);

  // Sync route parameters (tab, memberId, certId)
  useEffect(() => {
    if (params.tab === 'wallet' || params.certId) {
      setActiveTab('wallet');
    } else if (params.tab === 'id_card') {
      setActiveTab('id_card');
    }
    if (params.memberId && typeof params.memberId === 'string') {
      setSelectedMemberId(params.memberId);
    }
  }, [params.tab, params.certId, params.memberId]);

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
                onRetry={() => loadDigitalId(selectedMemberId)}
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
        onSelect={(memId) => setSelectedMemberId(memId)}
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
