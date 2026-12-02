import type { DashboardData } from '../../interfaces/admin.interface';

export interface IDashboardService {
  get(): Promise<DashboardData>;
}
