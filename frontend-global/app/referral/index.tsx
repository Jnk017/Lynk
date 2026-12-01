import { useReleaseCapabilities } from '../../src/hooks/useReleaseCapabilities';
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Share,
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../src/services/api';
import { API_ENDPOINTS } from '../../src/constants/api';
import { GlassCard } from '../../src/components/ui/GlassCard';
import { NeonButton } from '../../src/components/ui/NeonButton';
import { ReferralStats, RevenueDistribution, RevenuePool } from '../../src/types/api';
import { getErrorMessage } from '../../src/utils/errors';
import { COLORS, TYPOGRAPHY, GRADIENTS, SPACING, SHADOWS } from '../../src/constants/theme';

interface ReferralDashboardStats extends ReferralStats {
  totalReferrals?: number;
  qualifyingReferrals?: number;
  referralsNeeded?: number;
}

interface FounderRevenueDistribution extends RevenueDistribution {
  pool?: { period?: string };
}

export default function ReferralScreen() {
  const release = useReleaseCapabilities();
  const rewardsEnabled = release.allows('founderRewards');
  const [shareError, setShareError] = useState<string | null>(null);
  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsError,
    error: statsErrorValue,
    refetch: refetchStats,
    isFetching: statsFetching,
  } = useQuery<ReferralDashboardStats>({
    queryKey: ['referralStats'],
    queryFn: () => api.get<ReferralDashboardStats>(API_ENDPOINTS.referral.stats),
  });

  const { data: distributions = [], isError: distributionsError } = useQuery<FounderRevenueDistribution[]>({
    queryKey: ['distributions'],
    enabled: rewardsEnabled,
    queryFn: () => api.get<FounderRevenueDistribution[]>(API_ENDPOINTS.referral.distributions),
  });

  const { data: pools = [], isError: poolsError } = useQuery<RevenuePool[]>({
    queryKey: ['revenuePools'],
    enabled: rewardsEnabled,
    queryFn: () => api.get<RevenuePool[]>(API_ENDPOINTS.referral.pools),
  });

  const shareReferral = async () => {
    if (!stats?.referralCode) {
      setShareError('Referral code is not available yet.');
      return;
    }
    try {
      setShareError(null);
      await Share.share({
        message: `Join Lynk – the premium Web3 dating app! Use my referral code ${stats.referralCode} to register. https://lynk.app/r/${stats.referralCode}`,
      });
    } catch (error) {
      setShareError(getErrorMessage(error, 'Unable to open the share sheet.'));
    }
  };

  const qualifyingReferrals = stats?.qualifyingReferrals || 0;
  const progress = stats ? Math.min((qualifyingReferrals / 5) * 100, 100) : 0;

  return (
    <View style={styles.container}>
      <LinearGradient colors={GRADIENTS.dark} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={styles.backText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.title}>{rewardsEnabled ? 'Founder Dashboard' : 'Referrals'}</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          {statsLoading ? (
            <GlassCard>
              <Text style={styles.sectionTitle}>Loading referral information...</Text>
            </GlassCard>
          ) : statsError ? (
            <GlassCard style={styles.errorCard}>
              <Text style={styles.errorText}>{getErrorMessage(statsErrorValue, 'Unable to load referral stats.')}</Text>
              <NeonButton label="Retry" onPress={() => refetchStats()} loading={statsFetching} variant="outline" />
            </GlassCard>
          ) : null}

          {/* Founder status card */}
          {!rewardsEnabled ? (
            <GlassCard><Text style={styles.nonFounderText}>Founder allocation and revenue sharing are unavailable in this release. Referrals do not grant financial rights during Alpha.</Text></GlassCard>
          ) : !statsLoading && !statsError && stats?.isFounder ? (
            <GlassCard style={[styles.founderCard, SHADOWS.goldGlow]}>
              <Text style={styles.founderTitle}>👑 Founder #{stats.founderRank}</Text>
              <Text style={styles.founderStatus}>
                {stats.isRevenueSharingActive
                  ? '✅ Revenue Sharing ACTIVE'
                  : `⏳ ${stats.referralsNeeded} more verified referral(s) needed`}
              </Text>

              {!stats.isRevenueSharingActive && (
                <View style={styles.progressSection}>
                  <View style={styles.progressBar}>
                    <View style={[styles.progressFill, { width: `${progress}%` }]} />
                  </View>
                  <Text style={styles.progressText}>
                    {stats.qualifyingReferrals} / 5 verified referrals
                  </Text>
                </View>
              )}
            </GlassCard>
          ) : !statsLoading && !statsError ? (
            <GlassCard style={styles.nonFounderCard}>
              <Text style={styles.nonFounderText}>
                ⚠️ You are not a Founder. The first 2500 member spots are taken. Founding status cannot be purchased.
              </Text>
            </GlassCard>
          ) : null}

          {/* Referral code */}
          {!statsError && (
          <GlassCard>
            <Text style={styles.sectionTitle}>Your Referral Code</Text>
            <View style={styles.codeBox}>
              <Text style={styles.referralCode}>{stats?.referralCode || '...'}</Text>
            </View>
            {shareError ? <Text style={styles.errorText}>{shareError}</Text> : null}
            <TouchableOpacity style={styles.shareBtn} onPress={shareReferral}>
              <LinearGradient
                colors={GRADIENTS.gold}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.shareGradient}
              >
                <Text style={styles.shareBtnText}>📤 Share Referral Link</Text>
              </LinearGradient>
            </TouchableOpacity>
          </GlassCard>
          )}

          {/* Stats overview */}
          {!statsError && (
          <GlassCard>
            <Text style={styles.sectionTitle}>Referral Stats</Text>
            {[
              { label: 'Total Referrals', value: stats?.totalReferrals || 0 },
              { label: 'Verified Referrals', value: stats?.verifiedReferrals || 0 },
              ...(rewardsEnabled ? [{ label: 'Qualifying for Rev. Share', value: stats?.qualifyingReferrals || 0 }] : []),
            ].map((item) => (
              <View key={item.label} style={styles.statRow}>
                <Text style={styles.statLabel}>{item.label}</Text>
                <Text style={styles.statValue}>{item.value}</Text>
              </View>
            ))}
          </GlassCard>
          )}

          {rewardsEnabled && (poolsError || distributionsError) && (
            <Text style={styles.errorText}>Some revenue history could not be loaded.</Text>
          )}

          {/* Revenue pools history */}
          {rewardsEnabled && pools.length > 0 && (
            <View>
              <Text style={styles.sectionHeader}>Revenue Pool History</Text>
              {pools.map((pool: RevenuePool) => (
                <GlassCard key={pool.id} style={{ marginBottom: SPACING.sm }}>
                  <View style={styles.poolHeader}>
                    <Text style={styles.poolPeriod}>📅 {pool.period}</Text>
                    <Text style={[styles.poolStatus, pool.status === 'completed' && { color: COLORS.success }]}>
                      {pool.status}
                    </Text>
                  </View>
                  <View style={styles.poolStats}>
                    <View style={styles.poolStat}>
                      <Text style={styles.poolStatValue}>${Number(pool.totalRevenue).toFixed(0)}</Text>
                      <Text style={styles.poolStatLabel}>Total Revenue</Text>
                    </View>
                    <View style={styles.poolStat}>
                      <Text style={styles.poolStatValue}>{pool.activeFounderCount}</Text>
                      <Text style={styles.poolStatLabel}>Active Founders</Text>
                    </View>
                    <View style={styles.poolStat}>
                      <Text style={[styles.poolStatValue, { color: COLORS.gold }]}>
                        ${Number(pool.dividendPerFounder).toFixed(2)}
                      </Text>
                      <Text style={styles.poolStatLabel}>Your Share</Text>
                    </View>
                  </View>
                </GlassCard>
              ))}
            </View>
          )}

          {/* Recent distributions */}
          {rewardsEnabled && distributions.length > 0 && (
            <View>
              <Text style={styles.sectionHeader}>My Distributions</Text>
              {distributions.slice(0, 5).map((dist: FounderRevenueDistribution) => (
                <View key={dist.id} style={styles.distRow}>
                  <View>
                    <Text style={styles.distPeriod}>{dist.pool?.period}</Text>
                    <Text style={styles.distStatus}>{dist.status}</Text>
                  </View>
                  <Text style={styles.distAmount}>+${Number(dist.amount).toFixed(2)}</Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SPACING.xl, paddingVertical: SPACING.md },
  backText: { color: COLORS.textSecondary, fontSize: 20 },
  title: { ...TYPOGRAPHY.h4 },
  scroll: { padding: SPACING.xl, gap: SPACING.md },
  founderCard: { backgroundColor: 'rgba(255,215,0,0.05)', borderColor: 'rgba(255,215,0,0.3)', gap: SPACING.sm },
  founderTitle: { fontSize: 22, fontWeight: '900', color: COLORS.gold },
  founderStatus: { color: COLORS.textSecondary, fontSize: 14 },
  progressSection: { gap: SPACING.xs, marginTop: SPACING.sm },
  progressBar: { height: 8, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: COLORS.gold, borderRadius: 4 },
  progressText: { color: COLORS.textTertiary, fontSize: 13 },
  nonFounderCard: { borderColor: COLORS.warning },
  nonFounderText: { color: COLORS.warning, fontSize: 14, lineHeight: 22 },
  errorCard: { borderColor: COLORS.error, gap: SPACING.md },
  errorText: { color: COLORS.error, lineHeight: 20, textAlign: 'center' },
  sectionTitle: { ...TYPOGRAPHY.label, marginBottom: SPACING.md },
  codeBox: { backgroundColor: COLORS.glass, borderRadius: 12, padding: SPACING.lg, alignItems: 'center', marginBottom: SPACING.md, borderWidth: 1, borderColor: COLORS.glassBorder },
  referralCode: { fontSize: 28, fontWeight: '900', color: COLORS.gold, letterSpacing: 4 },
  shareBtn: { borderRadius: 30, overflow: 'hidden' },
  shareGradient: { paddingVertical: SPACING.md, alignItems: 'center' },
  shareBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: SPACING.sm, borderBottomWidth: 1, borderBottomColor: COLORS.glassBorder },
  statLabel: { color: COLORS.textSecondary, fontSize: 15 },
  statValue: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '700' },
  sectionHeader: { ...TYPOGRAPHY.label, marginBottom: SPACING.md, marginTop: SPACING.sm },
  poolHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: SPACING.sm },
  poolPeriod: { ...TYPOGRAPHY.body, fontWeight: '600' },
  poolStatus: { color: COLORS.textTertiary, fontSize: 13 },
  poolStats: { flexDirection: 'row', justifyContent: 'space-around' },
  poolStat: { alignItems: 'center' },
  poolStatValue: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },
  poolStatLabel: { fontSize: 11, color: COLORS.textTertiary, marginTop: 2 },
  distRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: SPACING.sm, borderBottomWidth: 1, borderBottomColor: COLORS.glassBorder },
  distPeriod: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '600' },
  distStatus: { color: COLORS.textTertiary, fontSize: 12 },
  distAmount: { fontSize: 18, fontWeight: '800', color: COLORS.success },
});
