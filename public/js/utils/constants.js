window.FMC = window.FMC || {};

(function (FMC) {
  const CATEGORIES = ['Pothole', 'Garbage', 'Streetlight', 'Water Leakage', 'Other'];
  const STATUSES = ['Reported', 'Acknowledged', 'In Progress', 'Resolved'];
  const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
  const DEPARTMENTS = ['Roads', 'Sanitation', 'Electrical', 'Water Supply'];
  const WARDS = [
    'Savedi',
    'Maliwada',
    'Delhi Gate',
    'Station Road',
    'Tophkhana',
    'Gulmohar Road',
    'Burhanagar',
    'Kedgaon',
    'Nalegaon',
    'Bhingar',
  ];

  const STATUS_VAR = {
    Reported: 'var(--red)',
    Acknowledged: 'var(--amber)',
    'In Progress': 'var(--blue)',
    Resolved: 'var(--green)',
  };

  const SEVERITY_VAR = {
    Low: 'var(--muted)',
    Medium: 'var(--blue)',
    High: 'var(--amber)',
    Critical: 'var(--red)',
  };

  const CATEGORY_ICON = {
    Pothole: '🕳️',
    Garbage: '🗑️',
    Streetlight: '💡',
    'Water Leakage': '💧',
    Other: '📍',
  };

  const AHILYANAGAR = [19.0948, 74.7480];
  const URGENT_VOTES = 5;

  const isUrgent = (issue) => issue.status !== 'Resolved' && issue.upvoteCount >= URGENT_VOTES;

  function distanceM(a, b) {
    const R = 6371000;
    const rad = (x) => (x * Math.PI) / 180;
    const dLat = rad(b.lat - a.lat);
    const dLng = rad(b.lng - a.lng);
    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function avgFixDays(issues) {
    const days = issues
      .filter((i) => i.status === 'Resolved')
      .map((i) => {
        if (i.resolvedAt) {
          return (new Date(i.resolvedAt) - new Date(i.createdAt)) / 864e5;
        }
        const r = [...(i.statusHistory || [])].reverse().find((h) => h.status === 'Resolved');
        return r ? (new Date(r.at) - new Date(i.createdAt)) / 864e5 : null;
      })
      .filter((x) => x != null && x >= 0);
    return days.length ? days.reduce((a, b) => a + b, 0) / days.length : null;
  }

  function timeAgo(iso) {
    const s = (Date.now() - new Date(iso)) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m ago`;
    if (s < 86400) return `${Math.round(s / 3600)}h ago`;
    return `${Math.round(s / 86400)}d ago`;
  }

  function inferWardFromAddress(address = '') {
    const lower = address.toLowerCase();
    return WARDS.find((w) => lower.includes(w.toLowerCase())) || '';
  }

  function fileToDataUrl(file) {
    return new Promise((res) => {
      if (!file) return res(null);
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, 960 / img.width);
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          res(canvas.toDataURL('image/jpeg', 0.8));
        };
        img.onerror = () => res(null);
        img.src = fr.result;
      };
      fr.onerror = () => res(null);
      fr.readAsDataURL(file);
    });
  }

  FMC.constants = {
    CATEGORIES,
    STATUSES,
    SEVERITIES,
    DEPARTMENTS,
    WARDS,
    STATUS_VAR,
    SEVERITY_VAR,
    CATEGORY_ICON,
    AHILYANAGAR,
    URGENT_VOTES,
    isUrgent,
    distanceM,
    avgFixDays,
    timeAgo,
    inferWardFromAddress,
    fileToDataUrl,
  };
})(window.FMC);
