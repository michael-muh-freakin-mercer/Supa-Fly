import { describe, expect, it } from 'vitest';
import { checkKillSwitch } from './KillSwitchGate';

const on = async () => await Promise.resolve({ enabled: true });
const off = async () => await Promise.resolve({ enabled: false });
const missing = async () => await Promise.resolve(null);
const failing = async () => await Promise.reject(new Error('Supabase is down'));

describe('KillSwitchGate', () => {
  describe(checkKillSwitch, () => {
    it('refuses when the switch is on, in either mode', async () => {
      await expect(checkKillSwitch({ mode: 'live', connected: true, read: on })).resolves.toBe(
        'paused',
      );
      await expect(checkKillSwitch({ mode: 'sandbox', connected: true, read: on })).resolves.toBe(
        'paused',
      );
    });

    it('lets checkout go on when the switch is off', async () => {
      await expect(
        checkKillSwitch({ mode: 'live', connected: true, read: off }),
      ).resolves.toBeNull();
    });

    describe('live mode', () => {
      it('refuses when the switch can not be read', async () => {
        await expect(
          checkKillSwitch({ mode: 'live', connected: true, read: failing }),
        ).resolves.toBe('switch_unreadable');
        await expect(
          checkKillSwitch({ mode: 'live', connected: true, read: missing }),
        ).resolves.toBe('switch_unreadable');
      });

      it('refuses when SpinTrip is not connected', async () => {
        await expect(checkKillSwitch({ mode: 'live', connected: false, read: off })).resolves.toBe(
          'switch_unreadable',
        );
      });
    });

    describe('sandbox', () => {
      it('skips the switch when SpinTrip is not connected', async () => {
        await expect(
          checkKillSwitch({ mode: 'sandbox', connected: false, read: on }),
        ).resolves.toBeNull();
      });

      it('goes on when the switch can not be read', async () => {
        await expect(
          checkKillSwitch({ mode: 'sandbox', connected: true, read: failing }),
        ).resolves.toBeNull();
      });
    });
  });
});
