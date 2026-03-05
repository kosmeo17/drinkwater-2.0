/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DailyIntake {
  date: string; // YYYY-MM-DD
  amount: number;
  goal: number;
}

export interface ReminderSettings {
  enabled: boolean;
  frequency: number; // minutes
}

export const DEFAULT_GOAL = 2000;
export const QUICK_ADD_AMOUNTS = [200, 350, 500];
export const REMINDER_OPTIONS = [30, 60, 90];
