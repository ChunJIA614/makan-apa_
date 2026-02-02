import React, { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Location } from '../types';

// Fix Leaflet default icon issue
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

// Custom orange pin icon
const pinIcon = new L.Icon({
  iconUrl: 'data:image/svg+xml,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="42" viewBox="0 0 32 42">
      <path fill="#FF6B00" stroke="#fff" stroke-width="2" d="M16 2C8.268 2 2 8.268 2 16c0 10.5 14 24 14 24s14-13.5 14-24c0-7.732-6.268-14-14-14z"/>
      <circle fill="#fff" cx="16" cy="16" r="6"/>
    </svg>
  `),
  iconSize: [32, 42],
  iconAnchor: [16, 42],
  popupAnchor: [0, -42],
});

interface LocationPickerProps {
  initialLocation: Location | null;
  onLocationSelect: (location: Location, address: string) => void;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  showClearButton?: boolean;
  onClear?: () => void;
}

// Component to handle map click and drag
const MapClickHandler: React.FC<{
  position: Location;
  onPositionChange: (pos: Location) => void;
}> = ({ position, onPositionChange }) => {
  const map = useMap();
  const markerRef = useRef<L.Marker | null>(null);

  useMapEvents({
    click(e) {
      onPositionChange({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });

  useEffect(() => {
    if (markerRef.current) {
      markerRef.current.setLatLng([position.lat, position.lng]);
    }
  }, [position]);

  return (
    <Marker
      position={[position.lat, position.lng]}
      icon={pinIcon}
      draggable={true}
      ref={markerRef}
      eventHandlers={{
        dragend: (e) => {
          const marker = e.target;
          const pos = marker.getLatLng();
          onPositionChange({ lat: pos.lat, lng: pos.lng });
        },
      }}
    />
  );
};

// Component to update map center
const MapCenterUpdater: React.FC<{ center: Location; zoom?: number }> = ({ center, zoom }) => {
  const map = useMap();
  useEffect(() => {
    map.setView([center.lat, center.lng], zoom || map.getZoom());
  }, [center, zoom, map]);
  return null;
};

export const LocationPicker: React.FC<LocationPickerProps> = ({
  initialLocation,
  onLocationSelect,
  onClose,
  title = 'Pick Location',
  subtitle = 'Drag the pin or search for a location',
  showClearButton = false,
  onClear
}) => {
  const defaultLocation = initialLocation || { lat: 3.1390, lng: 101.6869 };
  const [selectedLocation, setSelectedLocation] = useState<Location>(defaultLocation);
  const [address, setAddress] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [mapCenter, setMapCenter] = useState<Location>(defaultLocation);
  const [mapZoom, setMapZoom] = useState(15);

  // Reverse geocode using Nominatim
  const reverseGeocode = async (location: Location) => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${location.lat}&lon=${location.lng}&zoom=18&addressdetails=1`,
        { headers: { 'Accept-Language': 'en' } }
      );
      const data = await response.json();
      if (data.display_name) {
        setAddress(data.display_name);
      } else {
        setAddress(`${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`);
      }
    } catch (e) {
      setAddress(`${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`);
    }
  };

  // Update address when location changes
  useEffect(() => {
    reverseGeocode(selectedLocation);
  }, [selectedLocation]);

  const handlePositionChange = (pos: Location) => {
    setSelectedLocation(pos);
  };

  // Search for a place using Nominatim
  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    
    setIsSearching(true);
    
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=1`,
        { headers: { 'Accept-Language': 'en' } }
      );
      const data = await response.json();
      
      if (data && data.length > 0) {
        const result = data[0];
        const newLoc = { lat: parseFloat(result.lat), lng: parseFloat(result.lon) };
        setSelectedLocation(newLoc);
        setMapCenter(newLoc);
        setMapZoom(17);
        setAddress(result.display_name);
      } else {
        alert('Place not found. Try a different search.');
      }
    } catch (e) {
      console.error('Search failed:', e);
      alert('Search failed. Please try again.');
    } finally {
      setIsSearching(false);
    }
  };

  // Confirm selection
  const handleConfirm = () => {
    onLocationSelect(selectedLocation, address);
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-black/50 flex items-center justify-center p-4">
      <div className="bg-base-100 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="p-4 border-b">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-lg">📍 {title}</h3>
            <button className="btn btn-sm btn-circle btn-ghost" onClick={onClose}>✕</button>
          </div>
          <p className="text-sm text-slate-500 mt-1">{subtitle}</p>
        </div>

        {/* Search Bar */}
        <div className="p-3 border-b bg-base-200">
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Search for a place..."
              className="input input-bordered input-sm flex-1"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            />
            <button 
              className="btn btn-sm btn-primary"
              onClick={handleSearch}
              disabled={isSearching}
            >
              {isSearching ? <span className="loading loading-spinner loading-xs"></span> : '🔍'}
            </button>
          </div>
        </div>

        {/* Map */}
        <div className="w-full h-64 sm:h-80">
          <MapContainer
            center={[mapCenter.lat, mapCenter.lng]}
            zoom={mapZoom}
            style={{ height: '100%', width: '100%' }}
            zoomControl={true}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapClickHandler position={selectedLocation} onPositionChange={handlePositionChange} />
            <MapCenterUpdater center={mapCenter} zoom={mapZoom} />
          </MapContainer>
        </div>

        {/* Selected Location Info */}
        <div className="p-4 border-t bg-base-100">
          <div className="flex items-start gap-3 mb-4">
            <div className="text-2xl">📍</div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm text-slate-700">Selected Location</p>
              <p className="text-xs text-slate-500 truncate">{address || 'Drag pin or tap map to select'}</p>
              <p className="text-xs text-slate-400 mt-1">
                {selectedLocation.lat.toFixed(5)}, {selectedLocation.lng.toFixed(5)}
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <button className="btn btn-ghost flex-1" onClick={onClose}>
              Cancel
            </button>
            {showClearButton && onClear && (
              <button 
                className="btn btn-outline btn-error flex-1"
                onClick={onClear}
              >
                🔓 Use GPS
              </button>
            )}
            <button 
              className="btn btn-primary flex-1 text-white"
              onClick={handleConfirm}
            >
              📌 Pin Here
            </button>
          </div>
        </div>

        {/* Instructions */}
        <div className="p-3 bg-base-200 text-center">
          <p className="text-xs text-slate-500">
            💡 Drag the pin, tap on map, or search to select location
          </p>
        </div>
      </div>
    </div>
  );
};
