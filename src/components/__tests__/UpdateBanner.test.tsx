/**
 * Le bandeau de mise à jour de l'app installée (PWA).
 *
 * Une nouvelle version déployée arrive en arrière-plan, mais ne s'applique
 * qu'au rechargement. Le rechargement n'est jamais imposé : Johan peut être en
 * pleine saisie après une séance. Il voit un bandeau et choisit le moment.
 *
 * Ce que ces tests protègent :
 *  - rien à l'écran tant qu'aucune nouvelle version n'est prête ;
 *  - le bandeau quand elle l'est, et « Mettre à jour » qui recharge l'app sur
 *    la nouvelle version (updateServiceWorker(true) de vite-plugin-pwa).
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  needRefresh: false,
  updateServiceWorker: vi.fn<(reloadPage?: boolean) => Promise<void>>(),
}));

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [mocks.needRefresh, () => {}],
    offlineReady: [false, () => {}],
    updateServiceWorker: mocks.updateServiceWorker,
  }),
}));

// import APRÈS les vi.mock
import { UpdateBanner } from '../UpdateBanner';

beforeEach(() => {
  mocks.needRefresh = false;
  mocks.updateServiceWorker.mockReset();
});

describe('UpdateBanner', () => {
  it('rien à l’écran tant qu’aucune nouvelle version n’est prête', () => {
    render(<UpdateBanner />);

    expect(screen.queryByText('Nouvelle version disponible')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mettre à jour' })).not.toBeInTheDocument();
  });

  it('nouvelle version prête : « Mettre à jour » recharge l’app sur la nouvelle version', async () => {
    const user = userEvent.setup();
    mocks.needRefresh = true;
    mocks.updateServiceWorker.mockResolvedValue(undefined);
    render(<UpdateBanner />);

    expect(screen.getByText('Nouvelle version disponible')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mettre à jour' }));

    expect(mocks.updateServiceWorker).toHaveBeenCalledWith(true);
  });
});
