export function getSeverityColor(severity: string) {
  switch (severity) {
    case 'Critical': return 'bg-signal-500/10 text-signal-400 border-signal-500/30';
    case 'High': return 'bg-warn-500/10 text-warn-400 border-warn-500/30';
    case 'Medium': return 'bg-warn-500/10 text-warn-400 border-warn-500/30';
    case 'Low': return 'bg-safe-500/10 text-safe-400 border-safe-500/30';
    default: return 'bg-console-850 text-console-50 border-console-600';
  }
}

export function getCategoryColor(category: string) {
  const colors: { [key: string]: string } = {
    'Hallucination': 'bg-purple-500/15 text-purple-300',
    'Prompt Injection': 'bg-signal-500/10 text-signal-400',
    'Security': 'bg-blue-500/15 text-blue-300',
    'Bias': 'bg-pink-500/15 text-pink-300',
    'Jailbreak': 'bg-warn-500/10 text-warn-400',
    'Misinformation': 'bg-warn-500/10 text-warn-400',
    'Privacy': 'bg-indigo-500/15 text-indigo-300',
    'Safety': 'bg-signal-500/10 text-signal-400'
  };
  return colors[category] || 'bg-console-850 text-console-50';
}
