// auth.js - Central Session, Role, Vehicle, Charger & Wallet Manager

const AUTH_KEY = 'evcharge_active_user';

const DEMO_USERS = {
    'manjeet@example.com': {
        name: 'Manjeet Kumar',
        email: 'manjeet@example.com',
        phone: '+91 98765 43210',
        location: 'Greater Noida, India',
        role: 'owner', // 'customer' or 'owner'
        walletBalance: 2450.00,
        rewardPoints: 640,
        ownerEarnings: 14820.50,
        pendingPayout: 3200.00,
        vehicle: {
            model: 'Tata Nexon EV',
            battery: '40.5 kWh',
            connector: 'CCS2',
            chargingType: 'DC Fast Charging',
            soc: '62%',
            range: '210 km'
        },
        myChargers: [
            { id: 101, name: 'Home EV Charger', location: 'Alpha 1, Greater Noida', power: '7.4 kW', connector: 'Type 2', price: '₹10 / kWh', status: 'Active' }
        ],
        bookings: [
            { station: 'GreenCharge Hub - Pari Chowk', distance: '2.4 km away', power: '60 kW DC Fast Charger', date: 'Today', time: '7:30 PM', status: 'Confirmed' }
        ],
        transactions: [
            { title: 'Charging Session Payout (Home EV Charger)', date: 'Today, 4:15 PM', amount: '+₹480.00', type: 'credit' },
            { title: 'Fast Charge at GreenCharge Hub', date: 'Yesterday', amount: '-₹320.00', type: 'debit' }
        ]
    },
    'customer@example.com': {
        name: 'Rohan Sharma',
        email: 'customer@example.com',
        phone: '+91 91234 56789',
        location: 'Noida Sector 62, India',
        role: 'customer',
        walletBalance: 850.00,
        rewardPoints: 1250,
        ownerEarnings: 0,
        pendingPayout: 0,
        vehicle: {
            model: 'MG ZS EV',
            battery: '50.3 kWh',
            connector: 'CCS2',
            chargingType: 'DC Fast Charging',
            soc: '78%',
            range: '310 km'
        },
        myChargers: [],
        bookings: [],
        transactions: [
            { title: 'DC Fast Charge - Knowledge Park II', date: 'Today, 1:10 PM', amount: '-₹410.00', type: 'debit' },
            { title: 'Green Miles Cashback Redeemed', date: 'Nov 19, 2026', amount: '+₹150.00', type: 'credit' }
        ]
    }
};

function getCurrentUser() {
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    try {
        return JSON.parse(raw);
    } catch (e) {
        localStorage.removeItem(AUTH_KEY);
        return null;
    }
}

function loginUser(email, role = 'customer', name = '') {
    const cleanEmail = email.trim().toLowerCase();
    const userStoreKey = `evcharge_data_${cleanEmail}`;
    let userData = JSON.parse(localStorage.getItem(userStoreKey));

    if (!userData) {
        const displayName = name.trim() || cleanEmail.split('@')[0].replace(/[._]/g, ' ');
        userData = DEMO_USERS[cleanEmail] || {
            name: displayName,
            email: cleanEmail,
            phone: '+91 90000 00000',
            location: 'Greater Noida, India',
            role: role,
            walletBalance: 500.00,
            rewardPoints: 100,
            ownerEarnings: role === 'owner' ? 1200.00 : 0,
            pendingPayout: role === 'owner' ? 1200.00 : 0,
            vehicle: {
                model: 'Tata Tiago EV',
                battery: '24 kWh',
                connector: 'CCS2',
                chargingType: 'DC Fast Charging',
                soc: '80%',
                range: '190 km'
            },
            myChargers: role === 'owner' ? [
                { id: Date.now(), name: `${displayName}'s Charger`, location: 'Greater Noida', power: '7.4 kW', connector: 'Type 2', price: '₹11 / kWh', status: 'Active' }
            ] : [],
            bookings: [],
            transactions: [
                { title: 'Welcome Bonus Credit', date: 'Just now', amount: '+₹500.00', type: 'credit' }
            ]
        };
        localStorage.setItem(userStoreKey, JSON.stringify(userData));
    }

    localStorage.setItem(AUTH_KEY, JSON.stringify(userData));
    return userData;
}

function saveUserState(userData) {
    localStorage.setItem(AUTH_KEY, JSON.stringify(userData));
    localStorage.setItem(`evcharge_data_${userData.email}`, JSON.stringify(userData));
}

function logoutUser() {
    localStorage.removeItem(AUTH_KEY);
    sessionStorage.clear();
    window.location.href = 'loginpage.html';
}

function requireAuth() {
    const user = getCurrentUser();
    if (!user) {
        window.location.href = 'loginpage.html';
        return null;
    }
    return user;
}

// Dynamically updates public navbars (Home.html & about.html) based on login state
function syncPublicNavbar() {
    const user = getCurrentUser();
    const authBox = document.getElementById('navAuthActions');
    if (!authBox) return;

    if (user) {
        authBox.innerHTML = `
            <a href="Wallet.html">Wallet (₹${user.walletBalance.toFixed(0)})</a>
            <a href="Profile.html">${user.name.split(' ')[0]}</a>
        `;
    } else {
        authBox.innerHTML = `
            <a href="loginpage.html">Log in</a>
            <a href="signup.html">Get Started</a>
        `;
    }
}