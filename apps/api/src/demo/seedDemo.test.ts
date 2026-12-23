import { describe, expect, it } from 'vitest';

import { DEMO_ACCOUNT } from './credentials';
import { seedDemo } from './seedDemo';

describe('the demo snapshot', () => {
  it('seeds a fictional integrator and its monitoring operation', {
    timeout: 180_000,
  }, async () => {
    const database = await seedDemo({
      SEED_CUSTOMERS: '24',
      SEED_JOB_FORMS: '36',
      SEED_SIM_CARDS: '60',
      SEED_QUOTATIONS: '12',
      SEED_INVOICES: '12',
      SEED_CONTRACTS: '6',
      SEED_SUBSCRIPTIONS: '16',
    });

    try {
      const {
        rows: [identity],
      } = await database.query<{
        workspace_name: string;
        user_name: string;
        email: string;
        website: string;
        cs_email: string;
        bank_account_name: string;
      }>(
        `select organization.name as workspace_name,
                  "user".name as user_name, "user".email,
                  workspace_profile.website, workspace_profile.cs_email,
                  workspace_profile.bank_account_name
           from organization, "user", workspace_profile
           where organization.name = $1 and "user".email = $2`,
        [DEMO_ACCOUNT.workspaceName, DEMO_ACCOUNT.email],
      );

      expect(identity).toEqual({
        workspace_name: 'Harbour Telematics',
        user_name: 'Morgan Vale',
        email: 'morgan.vale@harbourtelematics.example',
        website: 'harbourtelematics.example',
        cs_email: 'accounts@harbourtelematics.example',
        bank_account_name: 'Harbour Telematics',
      });

      const {
        rows: [counts],
      } = await database.query<{
        customer_count: number;
        vendor_customer_count: number;
        asset_count: number;
        tracker_count: number;
        camera_count: number;
        sim_count: number;
        stock_document_count: number;
        job_count: number;
        subscription_count: number;
        monthly_customer_subscription_count: number;
      }>(
        `select
             (select count(*)::int from customer) as customer_count,
             (select count(*)::int from customer
              where business_name ilike 'asset track'
                 or business_name = $1) as vendor_customer_count,
             (select count(*)::int from asset) as asset_count,
             (select count(*)::int from asset
              join asset_type on asset_type.id = asset.asset_type_id
              where asset_type.name in
                ('Standard Tracker', 'Satellite Tracker', 'Solar Tracker'))
              as tracker_count,
             (select count(*)::int from asset
              join asset_type on asset_type.id = asset.asset_type_id
              where asset_type.name in ('ADAS Camera', 'Dual Dash Camera'))
              as camera_count,
             (select count(*)::int from sim_card) as sim_count,
             (select
                (select count(*) from sim_card_receive) +
                (select count(*) from sim_card_activation) +
                (select count(*) from sim_card_deactivation))::int
              as stock_document_count,
             (select count(*)::int from job_form) as job_count,
             (select count(*)::int from subscription) as subscription_count,
             (select count(*)::int from subscription
              where interval = 'monthly' and party = 'customer'
                and customer_id is not null)
              as monthly_customer_subscription_count`,
        [DEMO_ACCOUNT.workspaceName],
      );

      expect(counts).toMatchObject({
        customer_count: 24,
        vendor_customer_count: 0,
        asset_count: 72,
        sim_count: 60,
        job_count: 36,
        subscription_count: 16,
      });
      expect(counts?.tracker_count).toBeGreaterThan(0);
      expect(counts?.camera_count).toBeGreaterThan(0);
      expect(counts?.stock_document_count).toBeGreaterThanOrEqual(7);
      expect(counts?.monthly_customer_subscription_count).toBeGreaterThan(0);
    } finally {
      await database.close();
    }
  });
});
