/**
 * The Halley Project - Countdown System
 * Accurate countdown to Halley's Comet return in 2061
 */

(function() {
    'use strict';

    // Configuration
    const CONFIG = {
        // Perihelion time from NASA/JPL Horizons (1P/Halley), rounded to the minute
        targetDate: new Date('2061-07-28T17:16:00Z'),
        updateInterval: 1000,
        language: document.documentElement.lang || 'en'
    };

    // Language strings
    const TRANSLATIONS = {
        'en': {
            years: 'Years',
            days: 'Days',
            hours: 'Hours',
            minutes: 'Minutes',
            seconds: 'Seconds',
            arrived: "Halley's Comet has arrived!"
        },
        'pt-BR': {
            years: 'Anos',
            days: 'Dias',
            hours: 'Horas',
            minutes: 'Minutos',
            seconds: 'Segundos',
            arrived: 'O Cometa Halley chegou!'
        },
        'pt': {
            years: 'Anos',
            days: 'Dias',
            hours: 'Horas',
            minutes: 'Minutos',
            seconds: 'Segundos',
            arrived: 'O Cometa Halley chegou!'
        }
    };

    // Get translation based on current language
    function getTranslation(key) {
        const lang = CONFIG.language;
        return (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) || TRANSLATIONS['en'][key];
    }

    // Same date and time as the target, a given number of years earlier (UTC)
    function yearsBeforeTarget(years) {
        const date = new Date(CONFIG.targetDate.getTime());
        date.setUTCFullYear(date.getUTCFullYear() - years);
        return date.getTime();
    }

    // Calculate time difference, counting whole calendar years first
    function calculateTimeDifference() {
        const now = Date.now();
        const target = CONFIG.targetDate.getTime();

        if (now >= target) {
            return {
                years: 0,
                days: 0,
                hours: 0,
                minutes: 0,
                seconds: 0,
                isArrived: true
            };
        }

        let years = CONFIG.targetDate.getUTCFullYear() - new Date(now).getUTCFullYear();
        if (yearsBeforeTarget(years) < now) {
            years--;
        }

        const seconds = Math.floor((yearsBeforeTarget(years) - now) / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);

        return {
            years: years,
            days: Math.floor(hours / 24),
            hours: hours % 24,
            minutes: minutes % 60,
            seconds: seconds % 60,
            isArrived: false
        };
    }

    // Format number with leading zero if needed
    function formatNumber(num, digits = 2) {
        return num.toString().padStart(digits, '0');
    }

    // Create countdown HTML structure
    function createCountdownStructure() {
        const container = document.getElementById('countdown');
        if (!container) return null;

        // Clear existing content
        container.innerHTML = '';

        // Create units
        const units = ['years', 'days', 'hours', 'minutes', 'seconds'];
        
        units.forEach(unit => {
            const unitDiv = document.createElement('div');
            unitDiv.className = 'countdown-unit';
            
            const valueDiv = document.createElement('div');
            valueDiv.className = 'countdown-value';
            valueDiv.id = unit;
            valueDiv.textContent = '00';
            
            const labelDiv = document.createElement('div');
            labelDiv.className = 'countdown-label-unit';
            labelDiv.textContent = getTranslation(unit);
            
            unitDiv.appendChild(valueDiv);
            unitDiv.appendChild(labelDiv);
            container.appendChild(unitDiv);
        });

        return container;
    }

    // Update countdown display
    function updateCountdown() {
        const time = calculateTimeDifference();
        
        if (time.isArrived) {
            const container = document.getElementById('countdown');
            if (container) {
                container.innerHTML = `<div class="countdown-arrived">${getTranslation('arrived')}</div>`;
            }
            return false; // Stop updating
        }

        // Update each unit
        const yearsEl = document.getElementById('years');
        const daysEl = document.getElementById('days');
        const hoursEl = document.getElementById('hours');
        const minutesEl = document.getElementById('minutes');
        const secondsEl = document.getElementById('seconds');

        if (yearsEl) yearsEl.textContent = time.years;
        if (daysEl) daysEl.textContent = time.days;
        if (hoursEl) hoursEl.textContent = formatNumber(time.hours);
        if (minutesEl) minutesEl.textContent = formatNumber(time.minutes);
        if (secondsEl) secondsEl.textContent = formatNumber(time.seconds);

        return true; // Continue updating
    }

    // Add smooth number transition effect
    function animateValue(element, newValue) {
        const currentValue = parseInt(element.textContent) || 0;
        
        if (currentValue !== newValue) {
            element.style.transform = 'scale(1.1)';
            element.textContent = formatNumber(newValue);
            
            setTimeout(() => {
                element.style.transform = 'scale(1)';
            }, 200);
        }
    }

    // Initialize countdown
    function initCountdown() {
        // Create structure if not exists
        const container = document.getElementById('countdown');
        if (!container) {
            console.warn('Countdown container not found');
            return;
        }

        // Check if structure needs to be created
        if (!container.querySelector('.countdown-unit')) {
            createCountdownStructure();
        }

        // Initial update
        updateCountdown();

        // Set up interval
        const intervalId = setInterval(() => {
            const shouldContinue = updateCountdown();
            if (!shouldContinue) {
                clearInterval(intervalId);
            }
        }, CONFIG.updateInterval);
    }

    // Public API
    window.HalleyCountdown = {
        init: initCountdown,
        update: updateCountdown,
        getTimeRemaining: calculateTimeDifference
    };

    // Auto-initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initCountdown);
    } else {
        initCountdown();
    }

})();