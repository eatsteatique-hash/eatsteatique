
@extends('layouts.app')

@section('title', 'The Coffee House | Coffee, Food & Good Moments')

@section('content')

{{-- Navigation --}}
<header class="site-header">
    <nav class="nav-container">
        <a href="#home" class="brand">
            <span class="brand-mark" aria-hidden="true">☕</span>
            <span class="brand-copy">
                <span class="brand-name">EATSTEATIQUE</span>
                <span class="brand-tagline">CAFE</span>
            </span>
        </a>

        <div class="nav-links">
            <a href="#home">Home</a>
            <a href="#about">About</a>
            <a href="#menu">Menu</a>
            <a href="#contact">Location</a>
            <a href="#contact">Contact</a>
            <a href="#features">Announcement</a>
        </div>

        <a href="#contact" class="nav-button">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7 8a7 7 0 0 0-14 0m14 0h2v-2a3 3 0 0 0-3-3h-1m-11 5H4v-2a3 3 0 0 1 3-3h1"/></svg>
            Admin
        </a>
    </nav>
</header>

<main>
    <section id="home" class="hero-section">
        <div class="hero-overlay"></div>

        <div class="hero-content">
            <p class="eyebrow">Good Coffee <span>•</span> Great Food <span>•</span> Better Days</p>

            <h1>
                Welcome to<br>
                <span>Eatsteatique Café</span>
            </h1>

            <p class="hero-description">
                A cozy space where great coffee, delicious food, and nature meet.
            </p>

            <div class="hero-actions">
                <a href="#menu" class="primary-button">Explore Our Menu <span aria-hidden="true">→</span></a>
            </div>
        </div>
    </section>

    <section id="about" class="about-hero" aria-labelledby="about-title">
        <div class="about-hero-copy">
            <h1 id="about-title">About Us</h1>
            <h2>More than just a coffee shop.</h2>
            <p>
                Eatsteatique Caf&eacute; is a modern caf&eacute; inspired by nature, where great coffee,
                good food, and a relaxing atmosphere come together. We aim to create a space
                where everyone feels at home.
            </p>
            <a class="about-menu-link" href="#menu">
                Explore Our Menu <span aria-hidden="true">&nbsp;&rsaquo;</span>
            </a>
        </div>
        <div class="about-hero-image" role="img" aria-label="Outdoor cafe surrounded by greenery"></div>
    </section>

    <section class="about-stats" aria-label="Cafe highlights">
        <article class="about-stat">
            <svg viewBox="0 0 40 40" aria-hidden="true">
                <path d="M19 35C6 27 7 14 15 5c12 7 13 19 4 30Z" fill="#87985b"/>
                <path d="m19 33-3-18m8 18c1-10 7-15 13-13-2 8-7 13-13 13Z" fill="#87985b"/>
            </svg>
            <strong>Est. 2023</strong>
            <span>Since</span>
        </article>

        <article class="about-stat">
            <svg viewBox="0 0 40 40" aria-hidden="true">
                <path d="M18 7c-6-5-10 3-3 7-7 3-9 12-2 18 8 7 20 2 22-7 2-8-4-13-10-12 3-4-2-9-7-6Z" fill="#70402d"/>
                <path d="M13 31 29 9" fill="none" stroke="#f5eddf" stroke-width="1.8"/>
            </svg>
            <strong>100% trusted</strong>
            <span>Quality Ingredients</span>
        </article>

        <article class="about-stat">
            <svg viewBox="0 0 40 40" aria-hidden="true">
                <path d="m20 3 4.7 11.2L37 15l-9.1 8 2.7 12L20 28.7 9.4 35l2.7-12L3 15l12.3-.8L20 3Z" fill="#30271e" stroke="#bcae95" stroke-width="1.5"/>
            </svg>
            <strong>Happy</strong>
            <span>Customers</span>
        </article>
    </section>
    
    <section id="features" class="features-section botanical-bg">
        <div class="features-grid">

            <article class="feature-card">
                <div class="feature-icon leaf-icon">
                    <svg viewBox="0 0 64 64" aria-hidden="true">
                        <path d="M32 55C11 44 9 23 22 7C42 17 47 36 32 55Z"
                              fill="currentColor"/>
                        <path d="M31 53L26 24"
                              fill="none" stroke="#F5EBDD"
                              stroke-width="2" stroke-linecap="round"/>
                        <path d="M36 53C37 37 48 29 59 32C56 45 47 53 36 53Z"
                              fill="currentColor"/>
                    </svg>
                </div>
                <h2>Fresh Ingredients Locally Sourced</h2>
            </article>

            <article class="feature-card">
                <div class="feature-icon coffee-icon">
                    <svg viewBox="0 0 64 64" aria-hidden="true">
                        <path d="M28 21C17 14 30 9 26 3C39 13 25 15 28 21Z"
                              fill="currentColor"/>
                        <path d="M12 25H49V37C49 46 41 51 30 51S12 46 12 37V25Z"
                              fill="currentColor"/>
                        <path d="M49 29H54C63 29 59 41 48 41"
                              fill="none" stroke="currentColor"
                              stroke-width="4" stroke-linecap="round"/>
                        <path d="M7 43C11 55 22 59 31 59C41 59 51 54 55 43"
                              fill="none" stroke="currentColor"
                              stroke-width="2.5" stroke-linecap="round"/>
                        <path d="M2 40C7 52 16 56 23 57"
                              fill="none" stroke="currentColor"
                              stroke-width="2" stroke-linecap="round"/>
                    </svg>
                </div>
                <h2>Premium Coffee Expertly Brewed</h2>
            </article>

            <article class="feature-card">
                <div class="feature-icon food-icon">
                    <svg viewBox="0 0 64 64" aria-hidden="true">
                        <path d="M8 36A26 26 0 0 1 52 15L32 36Z"
                              fill="none" stroke="currentColor"
                              stroke-width="2.5" stroke-linejoin="round"/>
                        <path d="M8 36L32 36L52 15A26 26 0 0 1 8 36Z"
                              fill="currentColor" opacity=".12"/>
                        <path d="M32 36L52 15L58 23L40 43Z"
                              fill="none" stroke="currentColor"
                              stroke-width="2.5" stroke-linejoin="round"/>
                        <path d="M8 36A26 26 0 0 0 40 57"
                              fill="none" stroke="currentColor"
                              stroke-width="2.5" stroke-linecap="round"/>
                        <circle cx="21" cy="28" r="2" fill="currentColor"/>
                        <circle cx="30" cy="17" r="2" fill="currentColor"/>
                        <circle cx="18" cy="40" r="2" fill="currentColor"/>
                        <circle cx="32" cy="47" r="2" fill="currentColor"/>
                        <circle cx="43" cy="30" r="2" fill="currentColor"/>
                    </svg>
                </div>
                <h2>Great Food Made with Love</h2>
            </article>

        </div>
    </section>

    {{-- Menu highlights --}}
    <section id="menu" class="menu-section section-padding">
        <div class="section-heading">
            <p class="eyebrow">MADE WITH CARE, SERVED WITH LOVE</p>
            <h2>A Taste of <span>Something Special</span></h2>
            <p>
                Whether you're craving your daily coffee or a satisfying meal,
                there's always something waiting for you.
            </p>
        </div>

        <div class="menu-grid">

            <article class="menu-card">
                <div class="menu-image menu-image-coffee">
                    <span class="image-placeholder-label">
                        Replace with coffee image
                    </span>
                </div>
                <div class="menu-card-content">
                    <span class="menu-category">OUR COFFEE</span>
                    <h3>Freshly Brewed Favorites</h3>
                    <p>
                        Comforting aromas and carefully prepared coffee
                        for your everyday moments.
                    </p>
                </div>
            </article>

            <article class="menu-card">
                <div class="menu-image menu-image-food">
                    <span class="image-placeholder-label">
                        Replace with food image
                    </span>
                </div>
                <div class="menu-card-content">
                    <span class="menu-category">SAVORY BITES</span>
                    <h3>Delicious Meals</h3>
                    <p>
                        Satisfying dishes made to complement your
                        favorite drink and brighten your day.
                    </p>
                </div>
            </article>

            <article class="menu-card">
                <div class="menu-image menu-image-dessert">
                    <span class="image-placeholder-label">
                        Replace with dessert image
                    </span>
                </div>
                <div class="menu-card-content">
                    <span class="menu-category">SWEET MOMENTS</span>
                    <h3>Treats & Desserts</h3>
                    <p>
                        A little sweetness to make your coffee break
                        even more memorable.
                    </p>
                </div>
            </article>

        </div>

        <div class="menu-cta">
            <a href="#contact" class="primary-button">Visit Us Today</a>
        </div>
    </section>

    {{-- Contact / visit section --}}
    <section id="contact" class="contact-section botanical-bg">
        <p class="eyebrow">YOUR TABLE IS WAITING</p>
        <h2>Good Coffee. Good Food.<br><span>Good Company.</span></h2>

        <p>
            We'd love to welcome you. Stop by and make yourself at home.
        </p>

        {{-- Replace these details with the client's actual information --}}
        <div class="contact-details">
            <p><strong>Visit us:</strong> Add the coffee shop address</p>
            <p><strong>Opening hours:</strong> Add the business hours</p>
            <p><strong>Contact:</strong> Add the shop's phone or social link</p>
        </div>
    </section>
</main>

<footer class="site-footer">
    <a href="#home" class="footer-brand">Eatsteatique Cafe</a>
    <p>Made with care, one cup at a time.</p>
    <p>&copy; {{ date('Y') }} Eatsteatique Cafe. All rights reserved.</p>
</footer>

@endsection
