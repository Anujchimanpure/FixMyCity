(function (FMC) {
  const { createContext, useContext, useState, useEffect, useRef } = React;
  const L = window.L;
  const { STATUS_VAR, CATEGORY_ICON, AHILYANAGAR, isUrgent } = FMC.constants;
  const { useI18n } = FMC;
  const { Link } = FMC.router;
  const { StatusChip } = FMC.components;

  const MapCtx = createContext(null);
  const MarkerCtx = createContext(null);

  function MapContainer({ center, zoom, style, className, children }) {
    const ref = useRef(null);
    const [map, setMap] = useState(null);

    useEffect(() => {
      const m = L.map(ref.current).setView(center, zoom);
      setMap(m);
      return () => {
        m.remove();
      };
    }, []);

    useEffect(() => {
      if (map && center && center[0] != null && center[1] != null) {
        map.flyTo(center, zoom || map.getZoom(), { duration: 0.6 });
      }
    }, [map, center?.[0], center?.[1], zoom]);

    return (
      <div ref={ref} style={style} className={className}>
        <MapCtx.Provider value={map}>{map ? children : null}</MapCtx.Provider>
      </div>
    );
  }

  function TileLayer({ url, attribution }) {
    const map = useContext(MapCtx);
    useEffect(() => {
      const layer = L.tileLayer(url, { attribution, maxZoom: 19 }).addTo(map);
      return () => {
        layer.remove();
      };
    }, [map, url]);
    return null;
  }

  function useMapEvents(handlers) {
    const map = useContext(MapCtx);
    const ref = useRef(handlers);
    ref.current = handlers;
    useEffect(() => {
      const bound = {};
      Object.keys(handlers).forEach((k) => {
        bound[k] = (e) => ref.current[k](e);
      });
      map.on(bound);
      return () => {
        map.off(bound);
      };
    }, [map]);
  }

  function Marker({ position, icon, children }) {
    const map = useContext(MapCtx);
    const [mk, setMk] = useState(null);
    useEffect(() => {
      const m = L.marker(position, { icon }).addTo(map);
      setMk(m);
      return () => {
        m.remove();
        setMk(null);
      };
    }, [map, position[0], position[1], icon.options.html]);
    return <MarkerCtx.Provider value={mk}>{children}</MarkerCtx.Provider>;
  }

  function Popup({ children }) {
    const mk = useContext(MarkerCtx);
    const [el] = useState(() => document.createElement('div'));
    useEffect(() => {
      if (!mk) return;
      mk.bindPopup(el);
      return () => {
        mk.unbindPopup();
      };
    }, [mk]);
    return ReactDOM.createPortal(children, el);
  }

  const pinIcon = (issue) =>
    L.divIcon({
      className: '',
      iconSize: [24, 24],
      iconAnchor: [12, 24],
      popupAnchor: [0, -24],
      html: `<div class="pin ${isUrgent(issue) ? 'urgent' : ''}" style="background:${
        STATUS_VAR[issue.status] || '#475569'
      }"></div>`,
    });

  const pickedIcon = L.divIcon({
    className: '',
    iconSize: [24, 24],
    iconAnchor: [12, 24],
    html: '<div class="pin" style="background:var(--accent);border-color:var(--ink)"></div>',
  });

  function Picker({ onPick }) {
    useMapEvents({ click: (e) => onPick?.(e.latlng) });
    return null;
  }

  function IssueMap({ issues = [], height = 460, center = AHILYANAGAR, zoom = 13, onPick, picked }) {
    const { t } = useI18n();
    const [targetCenter, setTargetCenter] = useState(picked ? [picked.lat, picked.lng] : center);
    const [targetZoom, setTargetZoom] = useState(zoom);

    useEffect(() => {
      if (picked) {
        setTargetCenter([picked.lat, picked.lng]);
      } else if (center) {
        setTargetCenter(center);
        setTargetZoom(zoom);
      }
    }, [picked?.lat, picked?.lng, center?.[0], center?.[1], zoom]);

    const recenterCity = () => {
      setTargetCenter(AHILYANAGAR);
      setTargetZoom(13);
    };

    const centerNearMe = () => {
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setTargetCenter([pos.coords.latitude, pos.coords.longitude]);
          setTargetZoom(15);
        },
        () => {}
      );
    };

    const fitAll = () => {
      if (!issues.length) return recenterCity();
      const lats = issues.map((i) => i.location.lat);
      const lngs = issues.map((i) => i.location.lng);
      setTargetCenter([
        (Math.min(...lats) + Math.max(...lats)) / 2,
        (Math.min(...lngs) + Math.max(...lngs)) / 2,
      ]);
      setTargetZoom(13);
    };

    return (
      <div className="relative overflow-hidden rounded-2xl border border-line">
        <MapContainer center={targetCenter} zoom={targetZoom} style={{ height, width: '100%' }} className="z-0">
          <TileLayer
            attribution="&copy; <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a>"
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {onPick && <Picker onPick={onPick} />}
          {picked && <Marker position={[picked.lat, picked.lng]} icon={pickedIcon} />}
          {issues.map((i) => (
            <Marker key={i._id} position={[i.location.lat, i.location.lng]} icon={pinIcon(i)}>
              <Popup>
                <div className="space-y-1 text-sm">
                  {i.trackingCode && (
                    <div className="font-mono text-[10px] font-bold text-muted">{i.trackingCode}</div>
                  )}
                  <div className="font-display font-bold">
                    {CATEGORY_ICON[i.category]} {i.title}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusChip status={i.status} />
                    <span className="text-xs">▲ {i.upvoteCount}</span>
                  </div>
                  {i.address && <div className="text-xs text-muted truncate">📍 {i.address}</div>}
                  <Link to={`/issue/${i._id}`} className="block font-bold text-link pt-1">
                    Open issue →
                  </Link>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
        <div className="absolute top-3 right-3 z-[400] flex gap-1.5 no-print">
          <button
            type="button"
            onClick={centerNearMe}
            title="Center map on your GPS location"
            className="rounded-lg bg-surface/90 px-2.5 py-1 text-xs font-bold text-ink shadow border border-line backdrop-blur hover:bg-surface"
          >
            📡 {t('nearMe')}
          </button>
          <button
            type="button"
            onClick={recenterCity}
            title="Center on Ahilyanagar city"
            className="rounded-lg bg-surface/90 px-2.5 py-1 text-xs font-bold text-ink shadow border border-line backdrop-blur hover:bg-surface"
          >
            🎯 Ahilyanagar
          </button>
          {issues.length > 1 && (
            <button
              type="button"
              onClick={fitAll}
              title="Fit all issues on map"
              className="rounded-lg bg-surface/90 px-2.5 py-1 text-xs font-bold text-ink shadow border border-line backdrop-blur hover:bg-surface"
            >
              🗺️ Fit all
            </button>
          )}
        </div>
        {onPick && !picked && (
          <div className="absolute bottom-3 left-3 z-[400] rounded-lg bg-surface/90 px-3 py-1.5 text-xs font-bold text-ink shadow border border-line backdrop-blur no-print">
            📍 Click anywhere on the map to set coordinates
          </div>
        )}
      </div>
    );
  }

  FMC.components.IssueMap = IssueMap;
})(window.FMC);
