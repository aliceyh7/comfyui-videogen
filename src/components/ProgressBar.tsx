'use client';

interface ProgressBarProps {
  progress: string;
}

export function ProgressBar({ progress }: ProgressBarProps) {
  const getProgressWidth = () => {
    if (progress === 'completed') return '100%';
    if (progress === 'error') return '0%';
    if (progress.includes('Preparing')) return '10%';
    if (progress.includes('Processing')) return '50%';
    if (progress.includes('Saving')) return '90%';
    return '0%';
  };

  const getProgressColor = () => {
    if (progress === 'completed') return 'bg-green-600';
    if (progress === 'error') return 'bg-red-600';
    return 'bg-blue-600';
  };

  return (
    <div className="w-full">
      <div className="w-full bg-gray-200 rounded-full h-2.5">
        <div
          className={`h-2.5 rounded-full transition-all duration-500 ${getProgressColor()}`}
          style={{ width: getProgressWidth() }}
        />
      </div>
      <p className={`mt-2 text-sm ${progress === 'error' ? 'text-red-600' : 'text-gray-600'} text-center`}>
        {progress}
      </p>
    </div>
  );
}