import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';
import { useAuth } from '../context/AuthContext';
import { useVehicles } from '../context/VehicleContext';
import { getStoredBookings } from '../lib/storage';
import {
  User,
  Car,
  Plus,
  Pencil,
  Trash2,
  CalendarCheck,
  BatteryCharging,
  Zap,
  CheckCircle2,
  ShieldCheck,
  Bell,
  CreditCard,
  HelpCircle,
  MapPin,
  Settings,
  LogOut,
  X,
  Plug,
  Gauge,
  Leaf,
  ChevronRight,
  Phone,
  Mail,
  Lock,
  Heart,
  CircleDollarSign,
  Clock,
  QrCode,
} from 'lucide-react';

export default function ProfilePage() {
  const navigate = useNavigate();

  const { user, updateProfile } = useAuth();

  const {
    vehicles = [],
    activeVehicleId,
    setActiveVehicleId,
    addVehicle,
    deleteVehicle,
  } = useVehicles();

  const [bookings] = useState(() => getStoredBookings() || []);

  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [addVehicleOpen, setAddVehicleOpen] = useState(false);
  const [selectedPass, setSelectedPass] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [location, setLocation] = useState(user?.location || '');

  const [make, setMake] = useState('Tata');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('2025');
  const [batteryCapacity, setBatteryCapacity] = useState('');
  const [connectorType, setConnectorType] = useState('CCS2');
  const [plate, setPlate] = useState('');

  const [notifications, setNotifications] = useState({
    bookingReminders: true,
    chargingCompleted: true,
    chargerAvailability: true,
    priceAlerts: false,
    promotions: false,
  });

  const [preferences, setPreferences] = useState({
    connector: 'CCS2',
    minimumPower: '30 kW',
    maximumPrice: '₹15 / kWh',
    fastCharging: true,
    privateChargers: true,
  });

  const savedChargers = [
    {
      id: 1,
      name: 'GreenCharge Station',
      distance: '2.4 km away',
      power: '60 kW',
      price: '₹12/kWh',
    },
    {
      id: 2,
      name: 'Highway EV Point',
      distance: '8.7 km away',
      power: '120 kW',
      price: '₹15/kWh',
    },
  ];

  const myChargers = user?.myChargers || [];

  const handleProfileSave = (e) => {
    e.preventDefault();

    const updatedData = {
      name: name.trim(),
      phone: phone.trim(),
      location: location.trim(),
    };

    if (typeof updateProfile === 'function') {
      updateProfile(updatedData);
    }

    setEditProfileOpen(false);
  };

  const handleAddVehicle = (e) => {
    e.preventDefault();

    if (!model.trim() || !batteryCapacity || !plate.trim()) {
      return;
    }

    addVehicle({
      make,
      model,
      year,
      batteryCapacity,
      currentBattery: 85,
      connectorType,
      plate: plate.toUpperCase(),
      range: '280 km',
      image:
        'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=600&q=80',
    });

    setAddVehicleOpen(false);
    setModel('');
    setBatteryCapacity('');
    setPlate('');
  };

  const handleLogout = () => {
    // Remove only common authentication/session keys.
    // Do not clear vehicle, booking or other project data.
    const authKeys = [
      'evcharge_active_user',
      'evcharge_user',
      'token',
      'authToken',
      'accessToken',
    ];

    authKeys.forEach((key) => localStorage.removeItem(key));
    sessionStorage.clear();

    navigate('/login');
  };

  const toggleNotification = (key) => {
    setNotifications((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const togglePreference = (key) => {
    setPreferences((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const Section = ({ title, icon: Icon, children, action }) => (
    <section className="bg-[#0D2921] border border-[#214438] rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {Icon && (
            <div className="p-2 rounded-xl bg-[#20D995]/10 text-[#20D995]">
              <Icon className="w-5 h-5" />
            </div>
          )}
          <h2 className="text-lg font-bold text-[#F5F7F6]">{title}</h2>
        </div>
        {action}
      </div>

      {children}
    </section>
  );

  const ActionButton = ({ children, onClick, danger = false }) => (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-2 rounded-xl text-xs font-bold transition ${
        danger
          ? 'border border-red-500/30 text-red-400 hover:bg-red-500/10'
          : 'bg-[#061A15] border border-[#214438] text-[#20D995] hover:border-[#20D995]'
      }`}
    >
      {children}
    </button>
  );

  const EmptyState = ({ message }) => (
    <div className="text-center py-8 text-[#A5B8AF] text-sm">
      {message}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#061A15] text-[#F5F7F6] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">

        {/* PROFILE HEADER */}
        <section className="rounded-3xl bg-gradient-to-r from-[#0D2921] via-[#13382D] to-[#0D2921] border border-[#214438] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-card-glow">

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="w-20 h-20 rounded-2xl bg-[#20D995]/10 border border-[#20D995]/30 flex items-center justify-center">
              <User className="w-10 h-10 text-[#20D995]" />
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-black">
                  {user?.name || 'EVCharge User'}
                </h1>

                <span className="text-[10px] bg-[#20D995]/20 text-[#20D995] font-bold px-2 py-1 rounded-full border border-[#20D995]/30">
                  <CheckCircle2 className="inline w-3 h-3 mr-1" />
                  Verified Account
                </span>
              </div>

              <p className="text-sm text-[#A5B8AF]">
                {user?.email || 'Email not available'}
              </p>

              <p className="text-sm text-[#A5B8AF]">
                {user?.phone || phone || 'Phone not available'}
              </p>

              <p className="text-xs text-[#20D995] font-semibold">
                {vehicles.length} registered vehicle
                {vehicles.length !== 1 ? 's' : ''}
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              setName(user?.name || '');
              setPhone(user?.phone || '');
              setLocation(user?.location || '');
              setEditProfileOpen(true);
            }}
            className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm bg-[#20D995] text-[#061A15] hover:bg-[#1ab87e]"
          >
            <Pencil className="w-4 h-4" />
            Edit Profile
          </button>
        </section>

        {/* PROFILE NAVIGATION */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'overview', label: 'Overview', icon: User },
            { id: 'garage', label: 'My Vehicles', icon: Car },
            { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
            { id: 'settings', label: 'Settings', icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;

            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 transition ${
                  activeTab === tab.id
                    ? 'bg-[#20D995] text-[#061A15]'
                    : 'bg-[#0D2921] border border-[#214438] text-[#A5B8AF] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="space-y-6">

            {/* PERSONAL INFORMATION */}
            <Section
              title="Personal Information"
              icon={User}
              action={
                <ActionButton
                  onClick={() => setEditProfileOpen(true)}
                >
                  Edit
                </ActionButton>
              }
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { label: 'Full Name', value: user?.name || name },
                  { label: 'Email', value: user?.email },
                  { label: 'Phone', value: user?.phone || phone },
                  { label: 'Location', value: user?.location || location },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="bg-[#061A15] border border-[#214438] rounded-xl p-4"
                  >
                    <p className="text-xs text-[#A5B8AF] mb-2">
                      {item.label}
                    </p>
                    <p className="text-sm font-semibold break-words">
                      {item.value || 'Not provided'}
                    </p>
                  </div>
                ))}
              </div>
            </Section>

            {/* ACTIVE VEHICLE */}
            <Section title="My Vehicle" icon={Car}>
              {vehicles.length > 0 ? (
                (() => {
                  const activeVehicle =
                    vehicles.find((v) => v.id === activeVehicleId) ||
                    vehicles[0];

                  return (
                    <div className="bg-[#061A15] border border-[#214438] rounded-2xl p-5 space-y-4">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h3 className="text-lg font-bold">
                            {activeVehicle.make} {activeVehicle.model}
                          </h3>
                          <p className="text-xs text-[#A5B8AF] mt-1">
                            {activeVehicle.year} Model
                          </p>
                        </div>

                        <span className="text-xs text-[#20D995] bg-[#20D995]/10 px-3 py-1 rounded-full">
                          Active Vehicle
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="p-3 rounded-xl bg-[#0D2921]">
                          <BatteryCharging className="w-4 h-4 text-[#20D995] mb-2" />
                          <p className="text-[10px] text-[#A5B8AF]">
                            Battery
                          </p>
                          <p className="text-sm font-bold">
                            {activeVehicle.batteryCapacity || 'N/A'} kWh
                          </p>
                        </div>

                        <div className="p-3 rounded-xl bg-[#0D2921]">
                          <Plug className="w-4 h-4 text-[#20D995] mb-2" />
                          <p className="text-[10px] text-[#A5B8AF]">
                            Connector
                          </p>
                          <p className="text-sm font-bold">
                            {activeVehicle.connectorType || 'N/A'}
                          </p>
                        </div>

                        <div className="p-3 rounded-xl bg-[#0D2921]">
                          <Gauge className="w-4 h-4 text-[#20D995] mb-2" />
                          <p className="text-[10px] text-[#A5B8AF]">
                            Range
                          </p>
                          <p className="text-sm font-bold">
                            {activeVehicle.range || 'N/A'}
                          </p>
                        </div>

                        <div className="p-3 rounded-xl bg-[#0D2921]">
                          <Car className="w-4 h-4 text-[#20D995] mb-2" />
                          <p className="text-[10px] text-[#A5B8AF]">
                            Registration
                          </p>
                          <p className="text-sm font-bold break-words">
                            {activeVehicle.plate || 'N/A'}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <EmptyState message="No vehicles registered yet. Add a vehicle to your garage." />
              )}

              <button
                onClick={() => setActiveTab('garage')}
                className="text-sm text-[#20D995] font-semibold hover:underline"
              >
                Manage my garage →
              </button>
            </Section>

            {/* CHARGING PREFERENCES */}
            <Section
              title="Charging Preferences"
              icon={Settings}
              action={
                <ActionButton
                  onClick={() =>
                    setPreferences((prev) => ({
                      ...prev,
                      connector: prev.connector === 'CCS2' ? 'Type 2' : 'CCS2',
                    }))
                  }
                >
                  Change Connector
                </ActionButton>
              }
            >
              <div className="space-y-3">
                <div className="flex justify-between items-center p-3 bg-[#061A15] rounded-xl">
                  <span className="text-sm text-[#A5B8AF]">
                    Preferred Connector
                  </span>
                  <span className="text-sm font-bold text-[#20D995]">
                    {preferences.connector}
                  </span>
                </div>

                <div className="flex justify-between items-center p-3 bg-[#061A15] rounded-xl">
                  <span className="text-sm text-[#A5B8AF]">
                    Minimum Charging Power
                  </span>
                  <span className="text-sm font-bold">
                    {preferences.minimumPower}
                  </span>
                </div>

                <div className="flex justify-between items-center p-3 bg-[#061A15] rounded-xl">
                  <span className="text-sm text-[#A5B8AF]">
                    Maximum Price
                  </span>
                  <span className="text-sm font-bold">
                    {preferences.maximumPrice}
                  </span>
                </div>

                <div className="flex justify-between items-center p-3 bg-[#061A15] rounded-xl">
                  <span className="text-sm text-[#A5B8AF]">
                    Fast Charging
                  </span>
                  <button
                    onClick={() => togglePreference('fastCharging')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold ${
                      preferences.fastCharging
                        ? 'bg-[#20D995]/20 text-[#20D995]'
                        : 'bg-[#214438] text-[#A5B8AF]'
                    }`}
                  >
                    {preferences.fastCharging ? 'Enabled' : 'Disabled'}
                  </button>
                </div>

                <div className="flex justify-between items-center p-3 bg-[#061A15] rounded-xl">
                  <span className="text-sm text-[#A5B8AF]">
                    Private Chargers
                  </span>
                  <button
                    onClick={() => togglePreference('privateChargers')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold ${
                      preferences.privateChargers
                        ? 'bg-[#20D995]/20 text-[#20D995]'
                        : 'bg-[#214438] text-[#A5B8AF]'
                    }`}
                  >
                    {preferences.privateChargers ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              </div>
            </Section>

            {/* CHARGING OVERVIEW */}
            <Section title="Charging Overview" icon={Zap}>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { icon: Zap, value: '24', label: 'Total Sessions' },
                  { icon: BatteryCharging, value: '386 kWh', label: 'Energy Consumed' },
                  { icon: CircleDollarSign, value: '₹4,820', label: 'Total Spent' },
                  { icon: Leaf, value: '128 kg', label: 'CO₂ Saved' },
                ].map((stat) => {
                  const Icon = stat.icon;

                  return (
                    <div
                      key={stat.label}
                      className="bg-[#061A15] border border-[#214438] rounded-2xl p-5"
                    >
                      <Icon className="w-6 h-6 text-[#20D995] mb-3" />
                      <h3 className="text-xl font-black">
                        {stat.value}
                      </h3>
                      <p className="text-xs text-[#A5B8AF] mt-1">
                        {stat.label}
                      </p>
                    </div>
                  );
                })}
              </div>
            </Section>

            {/* UPCOMING BOOKINGS */}
            <Section
              title="Upcoming Bookings"
              icon={CalendarCheck}
              action={
                <button
                  onClick={() => setActiveTab('bookings')}
                  className="text-xs font-semibold text-[#20D995]"
                >
                  View All
                </button>
              }
            >
              {bookings.length > 0 ? (
                bookings.slice(0, 3).map((b) => (
                  <div
                    key={b.id}
                    className="bg-[#061A15] border border-[#214438] rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div>
                      <h3 className="font-bold">
                        {b.chargerName || b.station || 'Charging Station'}
                      </h3>
                      <p className="text-xs text-[#A5B8AF] mt-1">
                        {b.location || b.distance || 'Location not available'}
                      </p>
                      <p className="text-xs text-[#A5B8AF] mt-2">
                        {b.date || 'Date not available'} •{' '}
                        {b.timeSlot || b.time || 'Time not available'}
                      </p>
                    </div>

                    <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#20D995]/10 text-[#20D995]">
                      {b.status || 'Pending'}
                    </span>
                  </div>
                ))
              ) : (
                <EmptyState message="You have no upcoming bookings." />
              )}
            </Section>

            {/* SAVED CHARGERS */}
            <Section
              title="Saved Chargers"
              icon={Heart}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {savedChargers.map((charger) => (
                  <div
                    key={charger.id}
                    className="bg-[#061A15] border border-[#214438] rounded-xl p-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <h3 className="font-bold">
                        {charger.name}
                      </h3>
                      <p className="text-xs text-[#A5B8AF] mt-1">
                        {charger.distance}
                      </p>
                      <p className="text-xs text-[#20D995] mt-2">
                        {charger.power} • {charger.price}
                      </p>
                    </div>

                    <Heart className="w-5 h-5 text-[#20D995] fill-[#20D995]" />
                  </div>
                ))}
              </div>
            </Section>

            {/* OWNER CHARGERS */}
            {user?.role === 'owner' && (
              <Section
                title="My Chargers"
                icon={Plug}
                action={
                  <button
                    onClick={() => navigate('/host')}
                    className="px-3 py-2 rounded-xl text-xs font-bold bg-[#20D995] text-[#061A15]"
                  >
                    Manage Chargers
                  </button>
                }
              >
                <p className="text-sm text-[#A5B8AF]">
                  Manage the chargers you share with the EV community.
                </p>

                {myChargers.length > 0 ? (
                  myChargers.map((charger, index) => (
                    <div
                      key={charger.id || index}
                      className="bg-[#061A15] border border-[#214438] rounded-xl p-4"
                    >
                      <div className="flex flex-wrap justify-between gap-3">
                        <div>
                          <h3 className="font-bold">
                            {charger.name}
                          </h3>
                          <p className="text-xs text-[#A5B8AF] mt-2">
                            <MapPin className="inline w-3 h-3 mr-1" />
                            {charger.location}
                          </p>
                          <p className="text-xs text-[#A5B8AF] mt-1">
                            {charger.power} • {charger.connector}
                          </p>
                          <p className="text-xs text-[#20D995] mt-2">
                            {charger.price}
                          </p>
                        </div>

                        <span className="text-xs text-[#20D995]">
                          {charger.status || 'Active'}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <EmptyState message="You haven't listed any chargers yet." />
                )}
              </Section>
            )}
          </div>
        )}

        {/* GARAGE TAB */}
        {activeTab === 'garage' && (
          <Section
            title="My Electric Vehicles"
            icon={Car}
            action={
              <button
                onClick={() => setAddVehicleOpen(true)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#20D995] text-[#061A15] flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Add Vehicle
              </button>
            }
          >
            {vehicles.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {vehicles.map((v) => {
                  const isActive = activeVehicleId === v.id;

                  return (
                    <div
                      key={v.id}
                      className={`bg-[#061A15] rounded-2xl border p-5 space-y-4 ${
                        isActive
                          ? 'border-[#20D995]'
                          : 'border-[#214438]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-mono text-[#20D995]">
                          {v.plate || 'No plate'}
                        </span>

                        <div className="flex items-center gap-2">
                          {isActive && (
                            <span className="text-[10px] text-[#20D995] bg-[#20D995]/10 px-2 py-1 rounded-full">
                              Active
                            </span>
                          )}

                          {vehicles.length > 1 && (
                            <button
                              onClick={() => deleteVehicle(v.id)}
                              className="text-red-400 hover:text-red-300"
                              title="Remove vehicle"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="h-40 rounded-xl bg-[#0D2921] flex items-center justify-center overflow-hidden">
                        {v.image ? (
                          <img
                            src={v.image}
                            alt={`${v.make} ${v.model}`}
                            className="max-h-full max-w-full object-contain"
                          />
                        ) : (
                          <Car className="w-16 h-16 text-[#20D995]" />
                        )}
                      </div>

                      <div>
                        <h3 className="text-lg font-bold">
                          {v.make} {v.model}
                        </h3>
                        <p className="text-xs text-[#A5B8AF] mt-1">
                          {v.year} Model • {v.batteryCapacity} kWh
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-3 rounded-xl bg-[#0D2921]">
                          <p className="text-[10px] text-[#A5B8AF]">
                            Connector
                          </p>
                          <p className="text-sm font-bold text-[#20D995]">
                            {v.connectorType}
                          </p>
                        </div>

                        <div className="p-3 rounded-xl bg-[#0D2921]">
                          <p className="text-[10px] text-[#A5B8AF]">
                            Estimated Range
                          </p>
                          <p className="text-sm font-bold">
                            {v.range || 'N/A'}
                          </p>
                        </div>
                      </div>

                      {!isActive && (
                        <button
                          onClick={() => setActiveVehicleId(v.id)}
                          className="w-full py-2.5 rounded-xl text-xs font-bold border border-[#214438] hover:border-[#20D995]"
                        >
                          Set as Default Vehicle
                        </button>
                      )}

                      {isActive && (
                        <p className="text-center text-xs font-bold text-[#20D995]">
                          ✓ Primary Vehicle for Bookings
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState message="Your garage is empty. Add your first electric vehicle." />
            )}
          </Section>
        )}

        {/* BOOKINGS TAB */}
        {activeTab === 'bookings' && (
          <Section
            title="My Charging Reservations"
            icon={CalendarCheck}
          >
            {bookings.length > 0 ? (
              <div className="space-y-4">
                {bookings.map((b, index) => (
                  <div
                    key={b.id || index}
                    className="bg-[#061A15] border border-[#214438] rounded-2xl p-5 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row justify-between gap-4">
                      <div>
                        <h3 className="text-lg font-bold">
                          {b.chargerName || b.station || 'Charging Station'}
                        </h3>
                        <p className="text-xs text-[#A5B8AF] mt-2">
                          {b.location || b.distance || 'Location unavailable'}
                        </p>
                      </div>

                      <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#20D995]/10 text-[#20D995] h-fit">
                        {b.status || 'Pending'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div>
                        <p className="text-[#A5B8AF]">Date</p>
                        <p className="font-bold mt-1">
                          {b.date || 'N/A'}
                        </p>
                      </div>

                      <div>
                        <p className="text-[#A5B8AF]">Time</p>
                        <p className="font-bold mt-1">
                          {b.timeSlot || b.time || 'N/A'}
                        </p>
                      </div>

                      <div>
                        <p className="text-[#A5B8AF]">Vehicle</p>
                        <p className="font-bold mt-1">
                          {b.vehicle || 'N/A'}
                        </p>
                      </div>

                      <div>
                        <p className="text-[#A5B8AF]">Amount</p>
                        <p className="font-bold text-[#20D995] mt-1">
                          ₹{Number(b.cost || 0).toFixed(2)}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => setSelectedPass(b)}
                      className="px-4 py-2 rounded-xl bg-[#20D995] text-[#061A15] font-bold text-xs flex items-center gap-2"
                    >
                      <QrCode className="w-4 h-4" />
                      View Booking Pass
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState message="You haven't made any bookings yet." />
            )}
          </Section>
        )}

        {/* SETTINGS TAB */}
        {activeTab === 'settings' && (
          <div className="space-y-6">

            {/* NOTIFICATIONS */}
            <Section title="Notifications" icon={Bell}>
              <div className="space-y-3">
                {[
                  { key: 'bookingReminders', label: 'Booking Reminders' },
                  { key: 'chargingCompleted', label: 'Charging Completed' },
                  { key: 'chargerAvailability', label: 'Charger Availability' },
                  { key: 'priceAlerts', label: 'Price Alerts' },
                  { key: 'promotions', label: 'Promotional Notifications' },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between gap-4 p-3 bg-[#061A15] rounded-xl cursor-pointer"
                  >
                    <span className="text-sm">{item.label}</span>

                    <input
                      type="checkbox"
                      checked={notifications[item.key]}
                      onChange={() => toggleNotification(item.key)}
                      className="accent-[#20D995] w-4 h-4"
                    />
                  </label>
                ))}
              </div>
            </Section>

            {/* PAYMENTS */}
            <Section title="Payments" icon={CreditCard}>
              <div className="bg-[#061A15] rounded-xl p-4 flex flex-col sm:flex-row justify-between gap-4 sm:items-center">
                <div>
                  <p className="text-xs text-[#A5B8AF]">
                    Default Payment Method
                  </p>
                  <p className="font-bold mt-2">
                    UPI
                  </p>
                </div>

                <button
                  onClick={() => navigate('/wallet')}
                  className="px-4 py-2 rounded-xl border border-[#214438] text-[#20D995] text-xs font-bold"
                >
                  View Wallet
                </button>
              </div>
            </Section>

            {/* SECURITY */}
            <Section title="Security & Privacy" icon={ShieldCheck}>
              <div className="space-y-3">
                {[
                  { icon: Lock, label: 'Change Password', action: () => navigate('/forgot-password') },
                  { icon: Phone, label: 'Phone & Email' },
                  { icon: ShieldCheck, label: 'Two-Factor Authentication' },
                  { icon: Lock, label: 'Privacy Settings' },
                ].map((item) => {
                  const Icon = item.icon;

                  return (
                    <button
                      key={item.label}
                      onClick={item.action}
                      className="w-full flex items-center justify-between gap-3 p-4 bg-[#061A15] rounded-xl hover:border-[#20D995] border border-[#214438]"
                    >
                      <span className="flex items-center gap-3 text-sm">
                        <Icon className="w-4 h-4 text-[#20D995]" />
                        {item.label}
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#A5B8AF]" />
                    </button>
                  );
                })}
              </div>
            </Section>

            {/* HELP */}
            <Section title="Help & Contact" icon={HelpCircle}>
              <div className="space-y-3">
                {[
                  {
                    title: 'Help Center',
                    description: 'Find answers to common questions.',
                    icon: HelpCircle,
                  },
                  {
                    title: 'Contact Us',
                    description: 'Get in touch with our support team.',
                    icon: Phone,
                  },
                  {
                    title: 'Report a Problem',
                    description: 'Report an issue with a charger or booking.',
                    icon: ShieldCheck,
                  },
                  {
                    title: 'Send Feedback',
                    description: 'Help us improve the EV charging experience.',
                    icon: Mail,
                  },
                ].map((item) => {
                  const Icon = item.icon;

                  return (
                    <div
                      key={item.title}
                      className="flex items-start gap-3 p-4 bg-[#061A15] rounded-xl"
                    >
                      <Icon className="w-5 h-5 text-[#20D995] mt-1" />
                      <div>
                        <h3 className="font-bold text-sm">
                          {item.title}
                        </h3>
                        <p className="text-xs text-[#A5B8AF] mt-1">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Section>

            {/* ABOUT */}
            <Section title="About EVCharge" icon={Zap}>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-[#A5B8AF]">Terms & Conditions</span>
                  <ChevronRight className="w-4 h-4" />
                </div>

                <div className="flex justify-between gap-4">
                  <span className="text-[#A5B8AF]">Privacy Policy</span>
                  <ChevronRight className="w-4 h-4" />
                </div>

                <div className="flex justify-between gap-4">
                  <span className="text-[#A5B8AF]">App Version</span>
                  <span>1.0.0</span>
                </div>
              </div>
            </Section>

            {/* SIGN OUT */}
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 p-4 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 font-bold"
            >
              <LogOut className="w-5 h-5" />
              Sign Out
            </button>
          </div>
        )}

      </main>

      {/* EDIT PROFILE MODAL */}
      {editProfileOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#0D2921] border border-[#214438] rounded-3xl w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Edit Profile</h3>
              <button
                onClick={() => setEditProfileOpen(false)}
                className="text-[#A5B8AF] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleProfileSave} className="space-y-4">
              <div>
                <label className="block text-xs text-[#A5B8AF] mb-2">
                  Full Name
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full p-3 bg-[#061A15] border border-[#214438] rounded-xl text-sm outline-none focus:border-[#20D995]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#A5B8AF] mb-2">
                  Phone
                </label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full p-3 bg-[#061A15] border border-[#214438] rounded-xl text-sm outline-none focus:border-[#20D995]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#A5B8AF] mb-2">
                  Location
                </label>
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full p-3 bg-[#061A15] border border-[#214438] rounded-xl text-sm outline-none focus:border-[#20D995]"
                />
              </div>

              <button
                type="submit"
                className="w-full p-3 rounded-xl bg-[#20D995] text-[#061A15] font-bold text-sm"
              >
                Save Changes
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ADD VEHICLE MODAL */}
      {addVehicleOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#0D2921] border border-[#214438] rounded-3xl w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Add Electric Vehicle</h3>
              <button
                onClick={() => setAddVehicleOpen(false)}
                className="text-[#A5B8AF] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddVehicle} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#A5B8AF] mb-2">
                    Brand
                  </label>
                  <input
                    value={make}
                    onChange={(e) => setMake(e.target.value)}
                    required
                    className="w-full p-3 bg-[#061A15] border border-[#214438] rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#A5B8AF] mb-2">
                    Model
                  </label>
                  <input
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    required
                    className="w-full p-3 bg-[#061A15] border border-[#214438] rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#A5B8AF] mb-2">
                    Year
                  </label>
                  <input
                    type="number"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    required
                    className="w-full p-3 bg-[#061A15] border border-[#214438] rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#A5B8AF] mb-2">
                    Battery (kWh)
                  </label>
                  <input
                    type="number"
                    value={batteryCapacity}
                    onChange={(e) => setBatteryCapacity(e.target.value)}
                    required
                    className="w-full p-3 bg-[#061A15] border border-[#214438] rounded-xl text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#A5B8AF] mb-2">
                  Connector
                </label>
                <select
                  value={connectorType}
                  onChange={(e) => setConnectorType(e.target.value)}
                  className="w-full p-3 bg-[#061A15] border border-[#214438] rounded-xl text-sm"
                >
                  <option value="CCS2">CCS2</option>
                  <option value="Type 2">Type 2</option>
                  <option value="CHAdeMO">CHAdeMO</option>
                  <option value="Type 1">Type 1</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#A5B8AF] mb-2">
                  Registration Number
                </label>
                <input
                  value={plate}
                  onChange={(e) => setPlate(e.target.value.toUpperCase())}
                  required
                  className="w-full p-3 bg-[#061A15] border border-[#214438] rounded-xl text-sm font-mono"
                />
              </div>

              <button
                type="submit"
                className="w-full p-3 rounded-xl bg-[#20D995] text-[#061A15] font-bold text-sm"
              >
                Save Vehicle
              </button>
            </form>
          </div>
        </div>
      )}

      {/* BOOKING PASS MODAL */}
      {selectedPass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#0D2921] border border-[#20D995] rounded-3xl w-full max-w-sm p-6 space-y-5 text-center">
            <div className="flex items-center justify-between">
              <h3 className="font-bold">Booking Pass</h3>
              <button
                onClick={() => setSelectedPass(null)}
                className="text-[#A5B8AF]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <h4 className="text-lg font-bold">
                {selectedPass.chargerName || selectedPass.station}
              </h4>
              <p className="text-xs text-[#A5B8AF] mt-2">
                {selectedPass.date} • {selectedPass.timeSlot || selectedPass.time}
              </p>
            </div>

            <div className="bg-white p-6 rounded-2xl w-fit mx-auto">
              <QrCode className="w-36 h-36 text-[#061A15]" />
            </div>

            <p className="text-xs text-[#A5B8AF]">
              This is a demo booking pass interface.
            </p>

            <button
              onClick={() => setSelectedPass(null)}
              className="w-full p-3 rounded-xl bg-[#20D995] text-[#061A15] font-bold text-sm"
            >
              Close
            </button>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}