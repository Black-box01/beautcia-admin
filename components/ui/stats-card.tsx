import { cn } from '@/lib/utils';
import { LucideIcon, TrendingUp, TrendingDown } from 'lucide-react';
import { AreaChart, Area, ResponsiveContainer } from 'recharts';

interface StatsCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  trend?: {
    value: string;
    isPositive: boolean;
    label?: string;
  };
  sparklineData?: { value: number }[];
  className?: string;
}

export function StatsCard({ title, value, icon: Icon, trend, sparklineData, className }: StatsCardProps) {
  return (
    <div className={cn('bg-white p-6 rounded-xl border border-[#d2c4b5]/30 card-shadow', className)}>
      <div className="flex justify-between items-start mb-4">
        <div>
          <p className="text-[#5f5e5e] text-xs font-semibold uppercase tracking-wider mb-1">{title}</p>
          <h3 className="text-2xl font-bold text-[#0b1c30]" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>{value}</h3>
        </div>
        <div className="bg-[#795825]/10 p-2 rounded-lg">
          <Icon className="w-5 h-5 text-[#795825]" />
        </div>
      </div>
      {trend && (
        <div className="flex items-center gap-2">
          <span className={cn(
            'font-bold text-xs flex items-center gap-0.5',
            trend.isPositive ? 'text-[#10b981]' : 'text-[#ba1a1a]'
          )}>
            {trend.isPositive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
            {trend.value}
          </span>
          <span className="text-[#807568] text-[10px]">{trend.label || 'vs last month'}</span>
        </div>
      )}
      {sparklineData && sparklineData.length > 0 && (
        <div className="h-10 mt-3 -mx-1">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparklineData}>
              <defs>
                <linearGradient id={`spark-${title.replace(/\s/g, '')}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#B28B53" stopOpacity={0.2} />
                  <stop offset="100%" stopColor="#B28B53" stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey="value"
                stroke="#B28B53"
                strokeWidth={1.5}
                fill={`url(#spark-${title.replace(/\s/g, '')})`}
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
