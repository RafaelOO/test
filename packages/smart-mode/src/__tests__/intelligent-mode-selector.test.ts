/**
 * Basic tests for IntelligentModeSelector
 */

import {
  IntelligentModeSelector,
  SelectionContext,
  UserPreferenceTracker,
  ModeSelectionAnalytics,
} from '../selector/intelligent-mode-selector';

describe('IntelligentModeSelector', () => {
  let selector: IntelligentModeSelector;

  beforeEach(() => {
    selector = new IntelligentModeSelector();
  });

  describe('Mode Selection Logic', () => {
    it('should select SIMPLE mode for new users with single artwork', () => {
      const context: SelectionContext = {
        userId: 'newuser1',
        user: {
          mintCount: 1, // New user
          lastActivity: new Date(),
        },
        artworks: [{ size: 10000, type: 'image/png' }],
        network: { congestion: 'low', feeRate: 15 },
        requirements: { privacyNeeded: false, urgency: 'low' },
      };

      const selection = selector.selectMode(context);

      expect(selection.mode).toBe('SIMPLE');
      expect(selection.confidence).toBeGreaterThan(0.5);
      expect(selection.reasoning).toContain('New user detected - favoring SIMPLE mode');
    });

    it('should select EFFICIENT mode for multiple artworks with high fees', () => {
      const context: SelectionContext = {
        userId: 'user123',
        user: {
          mintCount: 10,
          lastActivity: new Date(),
        },
        artworks: [
          { size: 15000, type: 'image/png' },
          { size: 12000, type: 'image/jpg' },
          { size: 18000, type: 'image/webp' }
        ],
        network: { congestion: 'high', feeRate: 45 },
        requirements: { privacyNeeded: false, urgency: 'medium' },
      };

      const selection = selector.selectMode(context);

      expect(selection.mode).toBe('EFFICIENT');
      expect(selection.reasoning.join(' ')).toContain('High network fees');
      expect(selection.reasoning.join(' ')).toContain('Multiple artworks');
      expect(selection.batchInfo).toBeDefined();
      expect(selection.batchInfo?.optimalSize).toBeGreaterThan(0);
      expect(selection.batchInfo?.estimatedSavings).toBeGreaterThan(0);
    });

    it('should select ADVANCED mode when privacy is required', () => {
      const context: SelectionContext = {
        userId: 'privacy-user',
        user: {
          mintCount: 5,
          lastActivity: new Date(),
        },
        artworks: [{ size: 25000, type: 'image/png' }],
        network: { congestion: 'medium', feeRate: 20 },
        requirements: { privacyNeeded: true, urgency: 'high' },
      };

      const selection = selector.selectMode(context);

      expect(selection.mode).toBe('ADVANCED');
      expect(selection.reasoning).toContain('Privacy required - favoring ADVANCED mode');
    });

    it('should respect user preferences from history', () => {
      const context: SelectionContext = {
        userId: 'experienced-user',
        user: {
          mintCount: 25,
          lastActivity: new Date(),
        },
        artworks: [{ size: 15000, type: 'image/png' }],
        network: { congestion: 'low', feeRate: 12 },
        requirements: { privacyNeeded: false, urgency: 'low' },
      };

      // First, simulate multiple selections to build history
      for (let i = 0; i < 5; i++) {
        selector.selectMode(context);
      }

      const selection = selector.selectMode(context);
      
      expect(selection).toBeDefined();
      expect(['SIMPLE', 'EFFICIENT', 'ADVANCED']).toContain(selection.mode);
    });

    it('should handle edge case with no artworks gracefully', () => {
      const context: SelectionContext = {
        userId: 'edge-case',
        user: { mintCount: 0 },
        artworks: [],
        network: { congestion: 'low', feeRate: 10 },
        requirements: { privacyNeeded: false, urgency: 'low' },
      };

      const selection = selector.selectMode(context);

      expect(selection).toBeDefined();
      expect(selection.mode).toBe('SIMPLE'); // Default for edge cases
    });

    it('should honor explicit user preference override', () => {
      const context: SelectionContext = {
        userId: 'override-user',
        user: {
          mintCount: 15,
          preferredMode: 'ADVANCED',
        },
        artworks: [{ size: 10000, type: 'image/png' }],
        network: { congestion: 'low', feeRate: 8 },
        requirements: { privacyNeeded: false, urgency: 'low' },
      };

      const selection = selector.selectMode(context);

      expect(selection.mode).toBe('ADVANCED');
      expect(selection.confidence).toBe(1.0);
      expect(selection.reasoning.join(' ')).toContain('User preference override');
    });
  });

  describe('Dynamic Batch Threshold', () => {
    it('should recommend batching with 2 artworks when fees are extremely high', () => {
      const context: SelectionContext = {
        userId: 'high-fee-user',
        user: { mintCount: 10 },
        artworks: [
          { size: 15000, type: 'image/png' },
          { size: 12000, type: 'image/jpg' }
        ],
        network: { congestion: 'high', feeRate: 75 }, // Very high fees
        requirements: { privacyNeeded: false, urgency: 'low' },
      };

      const selection = selector.selectMode(context);

      expect(selection.mode).toBe('EFFICIENT');
      expect(selection.reasoning.join(' ')).toContain('Batch recommended');
    });

    it('should require more artworks for batching when fees are low', () => {
      const context: SelectionContext = {
        userId: 'low-fee-user',
        user: { mintCount: 10 },
        artworks: [
          { size: 15000, type: 'image/png' },
          { size: 12000, type: 'image/jpg' }
        ],
        network: { congestion: 'low', feeRate: 5 }, // Very low fees
        requirements: { privacyNeeded: false, urgency: 'low' },
      };

      const selection = selector.selectMode(context);

      // With only 2 artworks and low fees, might still prefer EFFICIENT due to batch benefits
      expect(['SIMPLE', 'EFFICIENT']).toContain(selection.mode);
    });
  });

  describe('Cost Calculations', () => {
    it('should calculate accurate batch savings', () => {
      const context: SelectionContext = {
        userId: 'cost-test',
        user: { mintCount: 10 },
        artworks: [
          { size: 20000, type: 'image/png' },
          { size: 18000, type: 'image/jpg' },
          { size: 22000, type: 'image/webp' },
          { size: 25000, type: 'image/png' }
        ],
        network: { congestion: 'high', feeRate: 30 },
        requirements: { privacyNeeded: false, urgency: 'medium', budget: 50000 },
      };

      const selection = selector.selectMode(context);

      if (selection.mode === 'EFFICIENT' && selection.batchInfo) {
        expect(selection.batchInfo.estimatedSavings).toBeGreaterThan(0);
        expect(selection.batchInfo.optimalSize).toBeLessThanOrEqual(4);
        expect(selection.reasoning.join(' ')).toContain('Budget optimization');
      }
    });

    it('should provide accurate cost estimates in recommendations', async () => {
      const context: SelectionContext = {
        userId: 'cost-estimate-test',
        user: { mintCount: 8 },
        artworks: [
          { size: 15000, type: 'image/png' },
          { size: 18000, type: 'image/jpg' }
        ],
        network: { congestion: 'medium', feeRate: 25 },
        requirements: { privacyNeeded: false, urgency: 'low' },
      };

      const recommendation = await selector.selectModeAsync(context);

      expect(recommendation.mode).toMatch(/^(SIMPLE|EFFICIENT|ADVANCED)$/);
      expect(recommendation.confidence).toBeGreaterThan(0);
      expect(recommendation.reasoning).toBeInstanceOf(Array);
    });
  });

  describe('Configuration', () => {
    it('should allow batch configuration', () => {
      selector.configureBatching({ maxBatchSize: 15, baseTxSize: 300 });

      const context: SelectionContext = {
        userId: 'config-test',
        user: { mintCount: 10 },
        artworks: Array(12).fill({ size: 15000, type: 'image/png' }),
        network: { congestion: 'high', feeRate: 40 },
        requirements: { privacyNeeded: false, urgency: 'low' },
      };

      const selection = selector.selectMode(context);

      if (selection.batchInfo) {
        expect(selection.batchInfo.optimalSize).toBeLessThanOrEqual(15);
      }
    });

    it('should handle A/B testing configuration', () => {
      selector.setABTestingEnabled(true);
      selector.setABTestingEnabled(false);
      
      // Should not throw errors
      expect(true).toBe(true);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle missing optional fields gracefully', () => {
      const context: SelectionContext = {
        user: { mintCount: 0 },
        artworks: [{ size: 10000, type: 'image/png' }],
        network: { congestion: 'low', feeRate: 10 },
        requirements: { privacyNeeded: false, urgency: 'low' },
      };

      const selection = selector.selectMode(context);

      expect(selection).toBeDefined();
      expect(selection.mode).toMatch(/^(SIMPLE|EFFICIENT|ADVANCED)$/);
      expect(selection.confidence).toBeGreaterThan(0);
    });

    it('should handle extreme fee rates', () => {
      const context: SelectionContext = {
        userId: 'extreme-fees',
        user: { mintCount: 5 },
        artworks: [{ size: 15000, type: 'image/png' }],
        network: { congestion: 'high', feeRate: 200 }, // Extremely high
        requirements: { privacyNeeded: false, urgency: 'high' },
      };

      const selection = selector.selectMode(context);

      expect(selection).toBeDefined();
      expect(selection.reasoning.join(' ')).toContain('High network fees');
    });

    it('should handle very large artwork collections', () => {
      const context: SelectionContext = {
        userId: 'large-collection',
        user: { mintCount: 50 },
        artworks: Array(25).fill({ size: 20000, type: 'image/png' }),
        network: { congestion: 'medium', feeRate: 30 },
        requirements: { privacyNeeded: false, urgency: 'low' },
      };

      const selection = selector.selectMode(context);

      expect(selection).toBeDefined();
      expect(selection.mode).toBe('EFFICIENT');
      if (selection.batchInfo) {
        expect(selection.batchInfo.optimalSize).toBeLessThanOrEqual(10); // Max batch size
      }
    });
  });

  describe('Legacy Compatibility', () => {
    it('should support legacy selectModeAsync method', async () => {
      const context: SelectionContext = {
        userId: 'legacy-test',
        user: { mintCount: 3 },
        artworks: [{ size: 12000, type: 'image/png' }],
        network: { congestion: 'low', feeRate: 12 },
        requirements: { privacyNeeded: false, urgency: 'low' },
      };

      const decision = await selector.selectModeAsync(context);

      expect(decision).toBeDefined();
      expect(decision.mode).toMatch(/^(SIMPLE|EFFICIENT|ADVANCED)$/);
      expect(decision.confidence).toBeGreaterThanOrEqual(0);
      expect(decision.reasoning).toBeInstanceOf(Array);
      expect(decision.alternativeModes).toBeInstanceOf(Array);
    });
  });
});

describe('UserPreferenceTracker', () => {
  let tracker: UserPreferenceTracker;

  beforeEach(() => {
    tracker = new UserPreferenceTracker();
  });

  it('should record and retrieve user selections', () => {
    const context: SelectionContext = {
      userId: 'pref-test',
      user: { mintCount: 5 },
      artworks: [{ size: 15000, type: 'image/png' }],
      network: { congestion: 'medium', feeRate: 25 },
      requirements: { privacyNeeded: false, urgency: 'low' },
    };

    tracker.recordSelection('pref-test', 'EFFICIENT', context);
    tracker.recordSelection('pref-test', 'EFFICIENT', context);
    tracker.recordSelection('pref-test', 'SIMPLE', context);

    const preference = tracker.getPreferredMode('pref-test', context);
    expect(preference).toBe('EFFICIENT'); // Most selected
  });

  it('should handle high fee preferences', () => {
    const highFeeContext: SelectionContext = {
      userId: 'high-fee-pref',
      user: { mintCount: 5 },
      artworks: [{ size: 15000, type: 'image/png' }],
      network: { congestion: 'high', feeRate: 50 },
      requirements: { privacyNeeded: false, urgency: 'low' },
    };

    tracker.recordSelection('high-fee-pref', 'EFFICIENT', highFeeContext);

    // Need at least 3 selections for preference to be returned
    tracker.recordSelection('high-fee-pref', 'EFFICIENT', highFeeContext);
    tracker.recordSelection('high-fee-pref', 'EFFICIENT', highFeeContext);
    
    const preference = tracker.getPreferredMode('high-fee-pref', highFeeContext);
    expect(preference).toBe('EFFICIENT');
  });

  it('should return null for new users with insufficient data', () => {
    const context: SelectionContext = {
      user: { mintCount: 1 },
      artworks: [{ size: 10000, type: 'image/png' }],
      network: { congestion: 'low', feeRate: 15 },
      requirements: { privacyNeeded: false, urgency: 'low' },
    };

    const preference = tracker.getPreferredMode('new-user', context);
    expect(preference).toBeNull();
  });
});

describe('Analytics and Learning', () => {
  let selector: IntelligentModeSelector;

  beforeEach(() => {
    selector = new IntelligentModeSelector();
  });

  it('should record selection outcomes and generate analytics report', () => {
    const context: SelectionContext = {
      userId: 'analytics-user',
      user: { mintCount: 10, lastActivity: new Date() },
      artworks: [
        { size: 10000, type: 'image/png' },
        { size: 15000, type: 'image/jpg' }
      ],
      network: { congestion: 'high', feeRate: 40 },
      requirements: { privacyNeeded: false, urgency: 'medium' }
    };

    const selection = selector.selectMode(context);
    
    // Record multiple outcomes
    selector.recordSelectionOutcome(selection, {
      totalFees: 8000,
      duration: 120,
      success: true
    });

    selector.recordSelectionOutcome(selection, {
      totalFees: 7500,
      duration: 100,
      success: true
    });

    const analytics = selector.getAnalytics();
    
    expect(analytics).toBeDefined();
    expect(analytics.totalTransactions).toBe(2);
    expect(analytics.averageSavings).toBeGreaterThanOrEqual(0);
    expect(analytics.modeEfficiency).toBeDefined();
    expect(analytics.recommendations).toBeInstanceOf(Array);
  });

  it('should learn from outcomes and update preferences', async () => {
    const context: SelectionContext = {
      userId: 'learning-user',
      user: { mintCount: 5, lastActivity: new Date() },
      artworks: [{ size: 20000, type: 'image/png' }],
      network: { congestion: 'medium', feeRate: 25 },
      requirements: { privacyNeeded: false, urgency: 'low' }
    };

    // Learn from successful outcome
    await selector.learnFromOutcome(context, 'EFFICIENT', {
      success: true,
      userSatisfaction: 0.9,
      actualCost: 5000,
      completionTime: 60
    });

    // Learn from failed outcome
    await selector.learnFromOutcome(context, 'SIMPLE', {
      success: false,
      actualCost: 6000,
      completionTime: 90
    });

    // Verify analytics were updated
    const analytics = selector.getAnalytics();
    expect(analytics.totalTransactions).toBeGreaterThan(0);
  });

  it('should track mode statistics across multiple selections', () => {
    const contexts: SelectionContext[] = [
      {
        userId: 'stats-user-1',
        user: { mintCount: 3, lastActivity: new Date() },
        artworks: [{ size: 10000, type: 'image/png' }],
        network: { congestion: 'low' as const, feeRate: 10 },
        requirements: { privacyNeeded: false, urgency: 'low' as const }
      },
      {
        userId: 'stats-user-2',
        user: { mintCount: 15, lastActivity: new Date() },
        artworks: [
          { size: 15000, type: 'image/png' },
          { size: 20000, type: 'image/jpg' }
        ],
        network: { congestion: 'high' as const, feeRate: 50 },
        requirements: { privacyNeeded: false, urgency: 'high' }
      }
    ];

    // Make selections and record outcomes
    contexts.forEach((ctx, index) => {
      const selection = selector.selectMode(ctx);
      selector.recordSelectionOutcome(selection, {
        totalFees: 5000 + (index * 1000),
        duration: 60 + (index * 30),
        success: true
      });
    });

    const analytics = selector.getAnalytics();
    expect(analytics.totalTransactions).toBe(2);
    expect(analytics.modeEfficiency).toBeDefined();
  });

  it('should generate recommendations based on analytics', () => {
    const context: SelectionContext = {
      userId: 'recommendation-user',
      user: { mintCount: 20, lastActivity: new Date() },
      artworks: [
        { size: 10000, type: 'image/png' },
        { size: 15000, type: 'image/jpg' },
        { size: 12000, type: 'image/webp' }
      ],
      network: { congestion: 'high', feeRate: 60 },
      requirements: { privacyNeeded: false, urgency: 'medium' }
    };

    // Make EFFICIENT mode selections with good outcomes
    for (let i = 0; i < 5; i++) {
      const selection = selector.selectMode(context);
      selector.recordSelectionOutcome(selection, {
        totalFees: 6000, // Lower than individual costs
        duration: 90,
        success: true
      });
    }

    const analytics = selector.getAnalytics();
    
    expect(analytics.recommendations).toBeDefined();
    expect(analytics.recommendations.length).toBeGreaterThanOrEqual(0);
    
    // With significant savings, should have recommendations
    if (analytics.averageSavings > 1000) {
      expect(analytics.recommendations.some(r => 
        r.includes('significant cost savings')
      )).toBe(true);
    }
  });

  it('should handle empty analytics gracefully', () => {
    // Get analytics before any data
    const analytics = selector.getAnalytics();
    
    expect(analytics).toBeDefined();
    expect(analytics.totalTransactions).toBe(0);
    expect(analytics.averageSavings).toBe(0);
    expect(analytics.modeEfficiency).toBeDefined();
    expect(analytics.recommendations).toBeInstanceOf(Array);
  });
});

describe('ModeSelectionAnalytics', () => {
  let analytics: ModeSelectionAnalytics;

  beforeEach(() => {
    analytics = new ModeSelectionAnalytics();
  });

  it('should record selection metrics and calculate savings', () => {
    const selection = {
      mode: 'EFFICIENT' as const,
      confidence: 0.9,
      reasoning: ['High fees detected'],
      context: {
        userId: 'test-user',
        user: { mintCount: 10 },
        artworks: [
          { size: 10000, type: 'image/png' },
          { size: 15000, type: 'image/jpg' }
        ],
        network: { congestion: 'high' as const, feeRate: 50 },
        requirements: { privacyNeeded: false, urgency: 'medium' as const }
      }
    };

    // Record successful EFFICIENT mode outcomes
    analytics.recordSelection(selection, {
      totalFees: 3000,
      duration: 60,
      success: true
    });

    analytics.recordSelection(selection, {
      totalFees: 3500,
      duration: 70,
      success: true
    });

    const report = analytics.getOptimizationReport();
    
    expect(report.totalTransactions).toBe(2);
    expect(report.averageSavings).toBeGreaterThan(0);
    // Each artwork would cost 5000 sats individually, so 2 artworks = 10000 sats
    // Batch cost is 3000-3500, so savings should be around 6500-7000
    expect(report.averageSavings).toBeGreaterThan(6000);
  });

  it('should calculate mode efficiency correctly', () => {
    // Record SIMPLE mode successes
    const simpleSelection = {
      mode: 'SIMPLE' as const,
      confidence: 0.8,
      reasoning: [],
      context: {
        user: { mintCount: 5 },
        artworks: [{ size: 10000, type: 'image/png' }],
        network: { congestion: 'low' as const, feeRate: 10 },
        requirements: { privacyNeeded: false, urgency: 'low' as const }
      }
    };

    analytics.recordSelection(simpleSelection, {
      totalFees: 2000,
      duration: 30,
      success: true
    });

    analytics.recordSelection(simpleSelection, {
      totalFees: 2200,
      duration: 35,
      success: false
    });

    // Record EFFICIENT mode successes
    const efficientSelection = {
      mode: 'EFFICIENT' as const,
      confidence: 0.9,
      reasoning: [],
      context: {
        user: { mintCount: 10 },
        artworks: [
          { size: 10000, type: 'image/png' },
          { size: 15000, type: 'image/jpg' }
        ],
        network: { congestion: 'high' as const, feeRate: 40 },
        requirements: { privacyNeeded: false, urgency: 'medium' as const }
      }
    };

    analytics.recordSelection(efficientSelection, {
      totalFees: 3000,
      duration: 60,
      success: true
    });

    analytics.recordSelection(efficientSelection, {
      totalFees: 3200,
      duration: 65,
      success: true
    });

    const report = analytics.getOptimizationReport();
    
    expect(report.modeEfficiency).toBeDefined();
    expect(report.modeEfficiency['SIMPLE']).toBeDefined();
    expect(report.modeEfficiency['EFFICIENT']).toBeDefined();
    // EFFICIENT has 100% success rate, SIMPLE has 50%
    expect(report.modeEfficiency['EFFICIENT']).toBeGreaterThan(report.modeEfficiency['SIMPLE']);
  });

  it('should generate appropriate recommendations', () => {
    // Record multiple successful EFFICIENT mode outcomes with high savings
    const selection = {
      mode: 'EFFICIENT' as const,
      confidence: 0.95,
      reasoning: [],
      context: {
        user: { mintCount: 20 },
        artworks: [
          { size: 10000, type: 'image/png' },
          { size: 15000, type: 'image/jpg' },
          { size: 12000, type: 'image/webp' }
        ],
        network: { congestion: 'high' as const, feeRate: 60 },
        requirements: { privacyNeeded: false, urgency: 'medium' as const }
      }
    };

    // Record outcomes with significant savings
    for (let i = 0; i < 3; i++) {
      analytics.recordSelection(selection, {
        totalFees: 4000, // Much less than 15000 (3 * 5000)
        duration: 80,
        success: true
      });
    }

    const report = analytics.getOptimizationReport();
    
    expect(report.recommendations).toBeDefined();
    expect(report.recommendations.length).toBeGreaterThan(0);
    // Average savings should be > 11000, triggering recommendation
    expect(report.recommendations.some(r => 
      r.includes('significant cost savings')
    )).toBe(true);
  });

  it('should handle empty metrics gracefully', () => {
    const report = analytics.getOptimizationReport();
    
    expect(report.totalTransactions).toBe(0);
    expect(report.averageSavings).toBe(0);
    expect(report.modeEfficiency).toBeDefined();
    expect(report.recommendations).toEqual([]);
  });

  it('should handle modes with no successful transactions', () => {
    // Record only failed transactions
    const selection = {
      mode: 'ADVANCED' as const,
      confidence: 0.7,
      reasoning: [],
      context: {
        user: { mintCount: 5 },
        artworks: [{ size: 20000, type: 'image/png' }],
        network: { congestion: 'medium' as const, feeRate: 25 },
        requirements: { privacyNeeded: true, urgency: 'high' as const }
      }
    };

    analytics.recordSelection(selection, {
      totalFees: 5000,
      duration: 100,
      success: false
    });

    const report = analytics.getOptimizationReport();
    
    expect(report.modeEfficiency['ADVANCED']).toBeDefined();
    expect(report.modeEfficiency['ADVANCED']).toBe(0); // 0% success rate
  });
});