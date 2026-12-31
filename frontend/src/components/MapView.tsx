import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import type { Product } from '../types';
import { isIsolatedPreview } from '../features/partnerPreview/sandbox';
import { createMapProductPopup, getMapProductStatus, getProductCoordinates, type MapProductStatus } from './mapProductPopup';

interface MapViewProps {
  products: Product[];
  onProductClick: (product: Product) => void;
}

const markerColors: Record<MapProductStatus, string> = {
  available: '#16a34a',
  out_of_stock: '#ea580c',
  popular: '#2563eb',
  unknown: '#6b7280',
};

function createCustomIcon(status: MapProductStatus) {
  // Les seules valeurs interpolées proviennent de markerColors, pas des produits.
  const color = markerColors[status];
  const svgIcon = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 36" width="32" height="48">
      <defs><filter id="shadow" x="-20%" y="-10%" width="140%" height="130%">
        <feDropShadow dx="0" dy="4" stdDeviation="3" flood-color="#000" flood-opacity="0.35"/>
      </filter></defs>
      <path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 24 12 24s12-15 12-24C24 5.4 18.6 0 12 0z" fill="${color}" filter="url(#shadow)"/>
      <circle cx="12" cy="11" r="6" fill="white" opacity="0.95"/>
      <circle cx="12" cy="11" r="3.5" fill="${color}"/>
    </svg>`;
  return L.divIcon({ html: svgIcon, className: 'custom-marker', iconSize: [32, 48], iconAnchor: [16, 48], popupAnchor: [0, -44] });
}

export default function MapView({ products, onProductClick }: MapViewProps) {
  const preview = isIsolatedPreview();
  const mapRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    if (preview || !mapRef.current || mapInstanceRef.current) return;
    const map = L.map(mapRef.current, {
      center: [34.5, 9.5], zoom: 7, zoomControl: false, scrollWheelZoom: 'center',
    });
    L.control.zoom({ position: 'topright' }).addTo(map);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 18,
    }).addTo(map);
    markersRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    setMapReady(true);
    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersRef.current = null;
      setMapReady(false);
    };
  }, [preview]);

  useEffect(() => {
    const markers = markersRef.current;
    if (!mapReady || !markers) return;
    markers.clearLayers();
    products.forEach((product) => {
      const coordinates = getProductCoordinates(product);
      if (!coordinates) return;
      const icon = createCustomIcon(getMapProductStatus(product));
      const popup = L.popup({ maxWidth: 290, minWidth: 270, className: 'custom-popup', autoPanPadding: L.point(30, 30) })
        .setContent(createMapProductPopup(product, onProductClick));
      L.marker(coordinates, { icon }).bindPopup(popup).addTo(markers);
    });
  }, [products, mapReady, onProductClick]);

  if (preview) return (
    <div role="status" className="flex h-full w-full items-center justify-center rounded-2xl bg-[#f8fafc] p-6 text-center text-sm text-gray-600">
      Carte indisponible dans cet aperçu isolé.
    </div>
  );

  return (
    <div
      ref={mapRef}
      className="w-full h-full rounded-2xl shadow-[0_20px_60px_rgba(15,23,42,0.20)] overflow-hidden border border-slate-200"
      style={{ minHeight: '520px', background: '#f8fafc' }}
    />
  );
}
