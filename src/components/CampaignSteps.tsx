import React from 'react';
import { Check } from 'lucide-react';

const STEPS = ['Describe', 'Approve tone', 'Generate', 'Review and launch'] as const;

interface CampaignStepsProps {
    /** 1-based position in the campaign flow. */
    current: 1 | 2 | 3 | 4;
    className?: string;
}

/** Shows where the user is in the create → tone → generate → dashboard flow. */
export const CampaignSteps: React.FC<CampaignStepsProps> = ({ current, className = '' }) => (
    <nav aria-label="Campaign progress" className={className}>
        {/* Phones: one line and a segmented bar */}
        <div className="sm:hidden">
            <p className="text-sm text-gray-300">
                Step {current} of {STEPS.length}: <span className="text-white font-semibold">{STEPS[current - 1]}</span>
            </p>
            <div className="flex gap-1.5 mt-2" aria-hidden="true">
                {STEPS.map((label, i) => (
                    <span key={label} className={`h-1 flex-1 rounded-full ${i < current ? 'bg-[#FF7A00]' : 'bg-white/15'}`} />
                ))}
            </div>
        </div>

        <ol className="hidden sm:flex items-center">
            {STEPS.map((label, i) => {
                const step = i + 1;
                const done = step < current;
                const active = step === current;
                return (
                    <li key={label} aria-current={active ? 'step' : undefined} className="flex items-center">
                        {i > 0 && (
                            <span aria-hidden="true" className={`w-6 lg:w-12 h-0.5 mx-3 rounded-full ${step <= current ? 'bg-[#FF7A00]' : 'bg-white/15'}`} />
                        )}
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 border-2 ${
                            active ? 'bg-[#FF7A00] border-[#FF7A00] text-gray-950'
                                : done ? 'border-[#FF7A00] text-[#FF7A00]'
                                    : 'border-white/25 text-gray-400'
                        }`}>
                            {done ? <Check className="w-3.5 h-3.5" strokeWidth={3} aria-hidden="true" /> : step}
                        </span>
                        <span className={`ml-2 text-sm whitespace-nowrap ${active ? 'text-white font-semibold' : done ? 'text-gray-300' : 'text-gray-400'}`}>
                            {label}
                            {done && <span className="sr-only"> (done)</span>}
                        </span>
                    </li>
                );
            })}
        </ol>
    </nav>
);
