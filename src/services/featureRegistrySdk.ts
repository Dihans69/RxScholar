/**
 * Developer Integration Framework — Future Feature Registration SDK.
 * Future RxScholar modules call registerFutureFeature() with a declarative manifest
 * so the Universal Master Admin Control Center auto-generates management toggles,
 * access controls, and schema-driven settings without building a custom admin screen.
 */

import { masterAdminClient } from './masterAdminClient';
import type { FeatureManifestInput } from '../types/masterAdmin';

export function createFeatureManifest(manifest: FeatureManifestInput): FeatureManifestInput {
  return {
    capability: 'REMOTE_EDITABLE',
    accessTier: 'free',
    version: '1.0.0',
    icon: '🧩',
    ...manifest,
  };
}

export async function registerFutureFeature(manifest: FeatureManifestInput) {
  return masterAdminClient.registerFeatureManifest(createFeatureManifest(manifest));
}
