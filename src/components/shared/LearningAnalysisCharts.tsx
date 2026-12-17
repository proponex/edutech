'use client';

import React, { useId } from 'react';
import { Activity, BarChart3, PieChart, TrendingUp } from 'lucide-react';
import type { StudentAnalysisTrendPoint } from '@/types';

export interface LearningBarItem {
  key: string;
  label: string;
  percentage: number;
  hasItems?: boolean;
  tagText?: string;
}

interface LearningAnalysisChartsProps {
  completedUnits: number;
  pendingUnits: number;
  overallPercentage: number;
  barTitle?: string;
  barItems: LearningBarItem[];
  barEmptyText?: string;
  barEmptyAction?: React.ReactNode;
  barFooterText: string;
  trendPoints: StudentAnalysisTrendPoint[];
  trendFooterText: string;
  trendEmptyFooterText?: string;
}

/**
 * Shared 3-card learning analytics visualization row (Donut Chart, Bar Chart, Line Graph)
 * used consistently across the Student Dashboard Analysis and Parent Child Analysis views.
 */
export function LearningAnalysisCharts({
  completedUnits,
  pendingUnits,
  overallPercentage,
  barTitle = 'Subject Mastery',
  barItems,
  barEmptyText = 'No subject mastery records yet.',
  barEmptyAction,
  barFooterText,
  trendPoints,
  trendFooterText,
  trendEmptyFooterText = 'Complete lessons or quizzes to plot your learning trend',
}: LearningAnalysisChartsProps) {
  const gradientId = useId().replace(/:/g, '');
  const clampedPct = Math.max(0, Math.min(100, Math.round(overallPercentage || 0)));
  const r = 45;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clampedPct / 100) * circ;

  const svgPoints = (trendPoints || []).map((pt, idx) => {
    const x = 15 + idx * 54;
    const clamped = Math.max(0, Math.min(100, Number(pt.percentage) || 0));
    const y = Math.round(110 - (clamped / 100) * 85);
    return { ...pt, x, y };
  });
  const polylineStr = svgPoints.map((p) => `${p.x},${p.y}`).join(' ');
  const areaStr =
    svgPoints.length > 0
      ? `${polylineStr} ${svgPoints[svgPoints.length - 1].x},110 ${svgPoints[0].x},110`
      : '';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Chart 1: Donut Chart - Completed vs Pending */}
      <div className="neo-container p-6 flex flex-col justify-between space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="card-title-fredoka text-sm uppercase tracking-wider text-[var(--text-dark)] flex items-center gap-2">
            <PieChart className="w-4 h-4 text-[var(--primary)]" />
            <span>Completion Ratio</span>
          </h3>
          <span className="text-[11px] font-ui font-semibold px-2.5 py-0.5 rounded-full badge-verified border border-[var(--border-soft)]">
            Donut Chart
          </span>
        </div>

        {/* SVG Donut */}
        <div className="flex items-center justify-center py-2">
          <div className="relative w-36 h-36 flex items-center justify-center">
            <svg className="w-36 h-36 transform -rotate-90" viewBox="0 0 110 110">
              <circle
                cx="55"
                cy="55"
                r={r}
                className="stroke-[#EDE9FE]"
                strokeWidth="11"
                fill="transparent"
              />
              <circle
                cx="55"
                cy="55"
                r={r}
                className="stroke-[var(--primary)] transition-all duration-700 ease-out"
                strokeWidth="11"
                strokeDasharray={circ}
                strokeDashoffset={offset}
                strokeLinecap="round"
                fill="transparent"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="kpi-number text-2xl text-[var(--text-dark)] leading-none">
                {clampedPct}%
              </span>
              <span className="text-[10px] text-[var(--text-body)] font-medium mt-1">Completed</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-around text-xs pt-2 border-t border-[var(--border-soft)]">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--primary)]" />
            <span className="text-[var(--text-body)] font-medium">Done:</span>
            <span className="font-bold text-[var(--text-dark)]">{completedUnits}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--border-soft)]" />
            <span className="text-[var(--text-body)] font-medium">Pending:</span>
            <span className="font-bold text-[var(--text-dark)]">{pendingUnits}</span>
          </div>
        </div>
      </div>

      {/* Chart 2: Subject / Course Mastery Horizontal Bar Chart */}
      <div className="neo-container p-6 flex flex-col justify-between space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="card-title-fredoka text-sm uppercase tracking-wider text-[var(--text-dark)] flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[var(--primary)]" />
            <span>{barTitle}</span>
          </h3>
          <span className="text-[11px] font-ui font-semibold px-2.5 py-0.5 rounded-full badge-verified border border-[var(--border-soft)]">
            Bar Chart
          </span>
        </div>

        <div className="space-y-3 flex-1 flex flex-col justify-center">
          {barItems.length > 0 ? (
            barItems.slice(0, 4).map((item) => (
              <div key={item.key} className="space-y-1">
                <div className="flex justify-between items-center text-xs font-semibold gap-2">
                  <span className="text-[var(--text-dark)] truncate max-w-[160px]">
                    {item.label}
                    {item.tagText && (
                      <span className="ml-1.5 text-[10px] font-bold text-amber-700">
                        {item.tagText}
                      </span>
                    )}
                  </span>
                  <span className="text-[var(--primary)] font-bold shrink-0">{item.percentage}%</span>
                </div>
                <div className="w-full h-2.5 progress-track rounded-full overflow-hidden border border-[var(--border-soft)]">
                  <div
                    className="h-full progress-bar-a rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.max(item.percentage, item.hasItems ? 4 : 0)}%`,
                    }}
                  />
                </div>
              </div>
            ))
          ) : (
            <div className="py-6 text-center space-y-2">
              <p className="text-xs text-[var(--text-body)] font-medium">{barEmptyText}</p>
              {barEmptyAction}
            </div>
          )}
        </div>

        <p className="text-[11px] text-[var(--text-body)] pt-2 border-t border-[var(--border-soft)] text-center">
          {barFooterText}
        </p>
      </div>

      {/* Chart 3: Weekly Progress Trend Line Graph */}
      <div className="neo-container p-6 flex flex-col justify-between space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="card-title-fredoka text-sm uppercase tracking-wider text-[var(--text-dark)] flex items-center gap-2">
            <Activity className="w-4 h-4 text-[var(--primary)]" />
            <span>Pace &amp; Consistency</span>
          </h3>
          <span className="text-[11px] font-ui font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            Line Graph
          </span>
        </div>

        {/* SVG Trend Line Chart */}
        <div className="py-2">
          {svgPoints.length > 0 ? (
            <>
              <svg className="w-full h-32 overflow-visible" viewBox="0 0 300 120">
                <defs>
                  <linearGradient id={`lavenderTrendGrad-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#D946EF" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                <line x1="0" y1="30" x2="300" y2="30" stroke="#E4DBFF" strokeDasharray="3 3" />
                <line x1="0" y1="70" x2="300" y2="70" stroke="#E4DBFF" strokeDasharray="3 3" />
                <line x1="0" y1="110" x2="300" y2="110" stroke="#E4DBFF" />
                <polygon points={areaStr} fill={`url(#lavenderTrendGrad-${gradientId})`} />
                <polyline
                  points={polylineStr}
                  fill="none"
                  stroke="#7C3AED"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {svgPoints.map((pt, idx) => (
                  <circle
                    key={pt.label}
                    cx={pt.x}
                    cy={pt.y}
                    r={idx === svgPoints.length - 1 ? 5 : 4}
                    fill={idx === svgPoints.length - 1 ? '#D946EF' : '#7C3AED'}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                ))}
              </svg>
              <div className="flex justify-between text-[10px] text-[var(--text-body)] font-medium pt-1">
                {svgPoints.map((pt, idx) => (
                  <span
                    key={pt.label}
                    className={idx === svgPoints.length - 1 ? 'text-[var(--text-dark)] font-bold' : ''}
                  >
                    {pt.label}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <>
              <svg className="w-full h-32 overflow-visible" viewBox="0 0 300 120">
                <line x1="0" y1="30" x2="300" y2="30" stroke="#E4DBFF" strokeDasharray="3 3" />
                <line x1="0" y1="70" x2="300" y2="70" stroke="#E4DBFF" strokeDasharray="3 3" />
                <line x1="15" y1="110" x2="285" y2="110" stroke="#E4DBFF" strokeWidth="3" strokeLinecap="round" />
              </svg>
              <div className="flex justify-between text-[10px] text-[var(--text-body)] font-medium pt-1">
                <span>Wk 1</span>
                <span>Wk 2</span>
                <span>Wk 3</span>
                <span>Wk 4</span>
                <span>Wk 5</span>
                <span className="text-[var(--text-dark)] font-bold">Current</span>
              </div>
            </>
          )}
        </div>

        <p className="text-[11px] text-[var(--text-body)] font-medium pt-2 border-t border-[var(--border-soft)] text-center flex items-center justify-center gap-1">
          <TrendingUp className="w-3.5 h-3.5 text-[var(--primary)]" />
          <span>{svgPoints.length > 0 ? trendFooterText : trendEmptyFooterText}</span>
        </p>
      </div>
    </div>
  );
}
