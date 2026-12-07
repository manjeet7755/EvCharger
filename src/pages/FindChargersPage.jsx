import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';
import ChargerCard from '../components/chargers/ChargerCard';
import FilterBar from '../components/chargers/FilterBar';
import InteractiveMap from '../components/chargers/InteractiveMap';
import VehicleStatsWidget from '../components/chargers/VehicleStatsWidget';
import BookingFlowModal from '../components/booking/BookingFlowModal';
import { getStoredChargers } from '../lib/storage';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { normalizeCharger, fetchNearbyChargersFromApi } from '../lib/geo';
import { useVehicles } from '../context/VehicleContext';
import { Map, List, Zap, AlertCircle, Crosshair, Navigation, Loader2 } from 'lucide-react';

export default function FindChargersPage() {
  const [searchParams] = useSearchParams();
  const initialLocation = searchParams.get('location') || '';
  const initialConnector = searchParams.get('connector') || 'any';
  const { activeVehicle } = useVehicles();

  const [rawChargers, setRawChargers] = useState(getStoredChargers);
  const [selectedCharger, setSelectedCharger] = useState(null);
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [chargerToBook, setChargerToBook] = useState(null);

  // Live GPS location state
  const [userLocation, setUserLocation] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState(null);
  const [focusUserTrigger, setFocusUserTrigger] = useState(0);

  // Filters State
  const [searchQuery, setSearchQuery] = useState(initialLocation);
  const [selectedConnector, setSelectedConnector] = useState(initialConnector);
  const [selectedSpeed, setSelectedSpeed] = useState('all');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortBy, setSortBy] = useState('recommended');

  // Mobile Tab (list vs map)
  const [mobileTab, setMobileTab] = useState('list'); // 'list' | 'map'
  const [dataSource, setDataSource] = useState(
    isSupabaseConfigured ? 'Live Supabase' : 'Local Verified Network'
  );

  const preferredConnector =
    selectedConnector !== 'any' ? selectedConnector : activeVehicle?.connectorType || null;

  // Request browser GPS coordinates
  const requestLiveLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser.');
      return;
    }

    setLocating(true);
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy
        };
        setUserLocation(coords);
        setFocusUserTrigger((prev) => prev + 1);
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationError('Location permission denied. Showing default charger network.');
        } else {
          setLocationError('Unable to fetch live GPS location. Showing default network.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000
      }
    );
  }, []);

  // Load live location on mount
  useEffect(() => {
    requestLiveLocation();
  }, [requestLiveLocation]);

  // Load chargers from backend geo-engine or Supabase / local fallback
  useEffect(() => {
    let cancelled = false;

    async function loadChargers() {
      if (userLocation) {
        try {
          const nearbyData = await fetchNearbyChargersFromApi({
            lat: userLocation.lat,
            lng: userLocation.lng,
            radiusKm: 100,
            connector: selectedConnector,
            availableOnly,
            sortBy
          });

          if (!cancelled && nearbyData?.chargers?.length > 0) {
            setRawChargers(nearbyData.chargers);
            setDataSource('Live Geo API');
            return;
          }
        } catch {
          // Gracefully fall back to Supabase or local store
        }
      }

      if (isSupabaseConfigured && supabase) {
        try {
          const { data, error } = await supabase
            .from('chargers')
            .select('*')
            .eq('is_active', true);

          if (!cancelled && !error && data && data.length > 0) {
            setRawChargers(data);
            setDataSource('Supabase Real-Time DB');
            return;
          }
        } catch (e) {
          console.warn('Could not query Supabase chargers, using local store:', e);
        }
      }

      if (!cancelled) {
        setRawChargers(getStoredChargers());
        setDataSource('Local Verified Network');
      }
    }

    loadChargers();

    return () => {
      cancelled = true;
    };
  }, [userLocation, selectedConnector, availableOnly, sortBy]);

  // Normalize chargers with live distance and recommendation score
  const chargers = useMemo(() => {
    return rawChargers
      .map((item) => normalizeCharger(item, userLocation, preferredConnector))
      .filter(Boolean);
  }, [rawChargers, userLocation, preferredConnector]);

  // Filter & Search Logic
  const filteredChargers = useMemo(() => {
    return chargers
      .filter((ch) => {
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchesName = ch.name?.toLowerCase().includes(q);
          const matchesAddress = ch.address?.toLowerCase().includes(q);
          const matchesCity = ch.city?.toLowerCase().includes(q);
          if (!matchesName && !matchesAddress && !matchesCity) return false;
        }

        if (selectedConnector !== 'any') {
          const hasConnector = ch.connectors.some(
            (c) => c.type.toLowerCase() === selectedConnector.toLowerCase()
          );
          if (!hasConnector) return false;
        }

        if (selectedSpeed !== 'all') {
          const maxKw = Math.max(...ch.connectors.map((c) => parseFloat(c.power) || 0));
          if (selectedSpeed === 'ultra' && maxKw < 150) return false;
          if (selectedSpeed === 'fast' && (maxKw < 50 || maxKw >= 150)) return false;
          if (selectedSpeed === 'standard' && maxKw > 22) return false;
        }

        if (availableOnly && (ch.status !== 'Available' || ch.availablePorts <= 0)) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'distance') {
          const distA = a.distanceKm ?? parseFloat(a.distance) ?? Number.POSITIVE_INFINITY;
          const distB = b.distanceKm ?? parseFloat(b.distance) ?? Number.POSITIVE_INFINITY;
          return distA - distB;
        }
        if (sortBy === 'rating') {
          return (b.rating || 0) - (a.rating || 0);
        }
        if (sortBy === 'price_low') {
          return (a.pricing?.perKwh || 0) - (b.pricing?.perKwh || 0);
        }
        if (sortBy === 'speed_high') {
          const maxA = Math.max(...a.connectors.map((c) => parseFloat(c.power) || 0));
          const maxB = Math.max(...b.connectors.map((c) => parseFloat(c.power) || 0));
          return maxB - maxA;
        }
        // Recommended: rank by live score first, then nearest distance
        const scoreDiff = (b.recommendationScore || 0) - (a.recommendationScore || 0);
        if (scoreDiff !== 0) return scoreDiff;
        return (a.distanceKm ?? Number.POSITIVE_INFINITY) - (b.distanceKm ?? Number.POSITIVE_INFINITY);
      });
  }, [chargers, searchQuery, selectedConnector, selectedSpeed, availableOnly, sortBy]);

  const topSuggestion = filteredChargers[0] || null;

  // Keep selectedCharger synced with filtered results
  useEffect(() => {
    if (filteredChargers.length === 0) {
      setSelectedCharger(null);
      return;
    }
    const stillVisible = selectedCharger && filteredChargers.some((c) => c.id === selectedCharger.id);
    if (!stillVisible) {
      setSelectedCharger(filteredChargers[0]);
    } else {
      const updatedSelected = filteredChargers.find((c) => c.id === selectedCharger.id);
      if (updatedSelected && updatedSelected !== selectedCharger) {
        setSelectedCharger(updatedSelected);
      }
    }
  }, [filteredChargers]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedConnector('any');
    setSelectedSpeed('all');
    setAvailableOnly(false);
    setSortBy('recommended');
  };

  const handleOpenBooking = (charger) => {
    setChargerToBook(charger);
    setIsBookingModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#061A15] text-[#F5F7F6] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">

        {/* Top Header & Data Source / Live Location Status */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-bold uppercase tracking-widest text-[#20D995]">
                Discovery Engine
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#20D995]" />
              <span className="text-xs text-[#A5B8AF]">
                {userLocation ? 'Live GPS Location' : 'Live Telemetry'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#F5F7F6] mt-0.5">
              Find & Reserve EV Chargers
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Live GPS button */}
            <button
              type="button"
              onClick={requestLiveLocation}
              disabled={locating}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-[#0D2921] border border-[#214438] hover:border-[#20D995] text-xs font-semibold text-[#20D995] transition-colors disabled:opacity-60"
            >
              {locating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Crosshair className="w-3.5 h-3.5" />
              )}
              <span>
                {locating
                  ? 'Detecting GPS...'
                  : userLocation
                    ? 'Update Live Location'
                    : 'Use Live Location'}
              </span>
            </button>

            {/* Database mode pill */}
            <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-[#0D2921] border border-[#214438] text-xs font-medium text-[#A5B8AF]">
              <span className="w-2 h-2 rounded-full bg-[#20D995]" />
              <span>Source: <strong className="text-[#F5F7F6]">{dataSource}</strong></span>
            </div>

            {/* Mobile View Toggle */}
            <div className="flex lg:hidden rounded-xl bg-[#0D2921] border border-[#214438] p-1">
              <button
                type="button"
                onClick={() => setMobileTab('list')}
                className={`p-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1 ${
                  mobileTab === 'list'
                    ? 'bg-[#20D995] text-[#061A15]'
                    : 'text-[#A5B8AF] hover:text-[#F5F7F6]'
                }`}
              >
                <List className="w-4 h-4" />
                <span>List</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('map')}
                className={`p-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1 ${
                  mobileTab === 'map'
                    ? 'bg-[#20D995] text-[#061A15]'
                    : 'text-[#A5B8AF] hover:text-[#F5F7F6]'
                }`}
              >
                <Map className="w-4 h-4" />
                <span>Map</span>
              </button>
            </div>
          </div>
        </div>

        {/* Live Location / Top Suggestion Banner */}
        {locationError && (
          <div className="px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between gap-3">
            <span>{locationError}</span>
            <button
              type="button"
              onClick={requestLiveLocation}
              className="font-bold underline hover:text-amber-200 shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {userLocation && topSuggestion && (
          <div className="p-4 rounded-2xl bg-[#0D2921] border border-[#20D995]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-card-glow">
            <div className="flex items-start sm:items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-[#20D995]/15 border border-[#20D995]/40 flex items-center justify-center shrink-0">
                <Navigation className="w-5 h-5 text-[#20D995]" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#20D995]">
                    Suggested Near Your Live Location
                  </span>
                  {activeVehicle?.connectorType && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#061A15] border border-[#214438] text-[#A5B8AF]">
                      Matches {activeVehicle.connectorType}
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-[#F5F7F6] mt-0.5">
                  {topSuggestion.name}{' '}
                  <span className="text-[#20D995] font-semibold">
                    {topSuggestion.distance ? `• ${topSuggestion.distance} away` : ''}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedCharger(topSuggestion)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#061A15] text-[#F5F7F6] border border-[#214438] hover:border-[#20D995] transition-colors"
              >
                Show on Map
              </button>
              <button
                type="button"
                onClick={() => handleOpenBooking(topSuggestion)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#20D995] text-[#061A15] hover:bg-[#1ab87e] flex items-center space-x-1"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Book Nearest</span>
              </button>
            </div>
          </div>
        )}

        {/* Global Filter Bar */}
        <FilterBar
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          selectedConnector={selectedConnector}
          setSelectedConnector={setSelectedConnector}
          selectedSpeed={selectedSpeed}
          setSelectedSpeed={setSelectedSpeed}
          availableOnly={availableOnly}
          setAvailableOnly={setAvailableOnly}
          sortBy={sortBy}
          setSortBy={setSortBy}
          onReset={handleResetFilters}
        />

        {/* Two-Column Discovery Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

          {/* Left Column: Charger Listings Cards */}
          <div className={`lg:col-span-7 space-y-4 ${mobileTab === 'map' ? 'hidden lg:block' : 'block'}`}>
            <div className="flex items-center justify-between text-xs text-[#A5B8AF] px-1">
              <span>Showing <strong className="text-[#20D995]">{filteredChargers.length}</strong> verified stations</span>
              <span>Click any station to locate on map</span>
            </div>

            {filteredChargers.length === 0 ? (
              <div className="bg-[#0D2921] border border-[#214438] rounded-2xl p-12 text-center space-y-4">
                <AlertCircle className="w-12 h-12 text-amber-400 mx-auto" />
                <h3 className="text-lg font-bold text-[#F5F7F6]">No Charging Stations Found</h3>
                <p className="text-sm text-[#A5B8AF] max-w-sm mx-auto">
                  We couldn't find any chargers matching your current filters. Try resetting filters or searching another area.
                </p>
                <button
                  onClick={handleResetFilters}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#20D995] text-[#061A15] hover:bg-[#1ab87e]"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredChargers.map((ch) => (
                  <ChargerCard
                    key={ch.id}
                    charger={ch}
                    isSelected={selectedCharger?.id === ch.id}
                    onSelect={(c) => setSelectedCharger(c)}
                    onBook={(c) => handleOpenBooking(c)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Interactive Map & Vehicle Stats */}
          <div className={`lg:col-span-5 space-y-6 lg:sticky lg:top-24 ${mobileTab === 'list' ? 'hidden lg:block' : 'block'}`}>

            {/* Interactive Map */}
            <div className="h-[460px]">
              <InteractiveMap
                chargers={filteredChargers}
                selectedCharger={selectedCharger}
                onSelectCharger={(c) => setSelectedCharger(c)}
                onBook={(c) => handleOpenBooking(c)}
                userLocation={userLocation}
                onLocateMe={requestLiveLocation}
                locating={locating}
                focusUserTrigger={focusUserTrigger}
              />
            </div>

            {/* Vehicle Stats Widget */}
            <VehicleStatsWidget nearbyStation={selectedCharger || topSuggestion} />

          </div>

        </div>

      </main>

      {/* Booking Modal */}
      {isBookingModalOpen && chargerToBook && (
        <BookingFlowModal
          charger={chargerToBook}
          isOpen={isBookingModalOpen}
          onClose={() => setIsBookingModalOpen(false)}
          onBookingSuccess={() => {
            setRawChargers((prev) => [...prev]);
          }}
        />
      )}

      <Footer />
    </div>
  );
}
