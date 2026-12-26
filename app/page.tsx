import Image from "next/image";
import Link from "next/link";
import LandingMotion from "./landing-motion";

const steps = [
  {number:"01", title:"Say what sounds good.", text:"Give Genie a craving, a budget, and anything you need to avoid.", kind:"say"},
  {number:"02", title:"See what fits.", text:"Genie searches menus in your city and builds a cart around your preferences.", kind:"find"},
  {number:"03", title:"Make it yours.", text:"Change quantities, check the total and ETA, then confirm when you’re ready.", kind:"review"},
] as const;

const cities = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"];
const prompts = [
  {title:"Something crispy", text:"Suggest a mild dosa for lunch.", image:"/food/dosa.webp", color:"dosa"},
  {title:"Something spicy", text:"Find me a spicy vegetarian dinner under ₹350.", image:"/food/paneer.webp", color:"paneer"},
  {title:"Something light", text:"Find a light vegetarian snack under ₹250.", image:"/food/chaat.webp", color:"chaat"},
];

function PromptArt({kind}: {kind: typeof steps[number]["kind"]}) {
  if (kind === "say") return <div className="step-art say-art" aria-hidden="true"><span>“Spicy, under ₹350.”</span><b>↗</b></div>;
  if (kind === "find") return <div className="step-art find-art" aria-hidden="true"><span>Vegetarian</span><span>Budget set</span><span>Allergen filters</span></div>;
  return <div className="step-art review-art" aria-hidden="true"><span>Review your cart</span><b>✓</b></div>;
}

export default function Homepage() {
  return <main id="landing" className="landing">
    <LandingMotion />
    <section className="hero shell" aria-labelledby="hero-title">
      <div className="hero-copy">
        <p className="eyebrow"><span className="signal" /> FOOD ORDERING, YOUR WAY</p>
        <h1 id="hero-title">Your craving,<br /><em>understood.</em></h1>
        <p className="hero-description">Tell Genie what sounds good, what you can spend, and what to leave out. Review your cart before you order.</p>
        <div className="hero-actions">
          <Link className="pill primary-pill" href="/genie">Find my next meal <span aria-hidden="true">↗</span></Link>
          <a className="text-action" href="#how">How it works <span aria-hidden="true">↓</span></a>
        </div>
        <div className="hero-facts"><span><b>6</b> cities</span><span><b>120</b> restaurants</span><span><b>3,000</b> dishes</span></div>
      </div>
      <div className="hero-visual">
        <div className="visual-frame">
          <Image src="/food/biryani.webp" alt="Vegetable biryani with roasted paneer and fresh herbs" fill priority sizes="(max-width: 760px) 92vw, 52vw" className="hero-image" />
        </div>
        <div className="order-note"><span className="note-icon" aria-hidden="true">✦</span><div><small>TRY ASKING GENIE</small><strong>“Biryani under ₹300, no peanuts.”</strong></div></div>
      </div>
    </section>

    <section id="how" className="how-section" aria-labelledby="how-title">
      <div className="shell">
        <div className="section-heading" data-reveal>
          <p className="eyebrow">HOW IT WORKS</p>
          <h2 id="how-title">From craving to cart.</h2>
        </div>
        <ol className="steps">
          {steps.map(step => <li key={step.number} data-reveal className={"step-card " + step.kind}>
            <span className="step-number">{step.number}</span>
            <PromptArt kind={step.kind} />
            <h3>{step.title}</h3><p>{step.text}</p>
          </li>)}
        </ol>
      </div>
    </section>

    <section id="cities" className="cities-section shell" aria-labelledby="cities-title">
      <div className="section-heading city-heading" data-reveal>
        <div><p className="eyebrow">ON THE MENU</p><h2 id="cities-title">Six cities.<br />So much to try.</h2></div>
        <ul className="city-list" aria-label="Supported cities">{cities.map(city => <li key={city}>{city}</li>)}</ul>
      </div>
      <div className="prompt-grid">
        {prompts.map(prompt => <Link key={prompt.color} href={{pathname:"/genie",query:{prompt:prompt.text}}} className={"prompt-card " + prompt.color} data-reveal>
          <div className="prompt-image"><Image src={prompt.image} alt="" fill sizes="(max-width: 630px) 85vw, 31vw" /></div>
          <div className="prompt-title"><span>{prompt.title}</span><span aria-hidden="true">↗</span></div>
        </Link>)}
      </div>
    </section>

    <section className="final-section" aria-labelledby="final-title">
      <div className="shell final-inner">
        <div data-reveal><p className="eyebrow">MEET YOUR NEXT MEAL</p><h2 id="final-title">What sounds<br />good today?</h2></div>
        <Link className="pill final-pill" href="/genie">Ask Genie <span aria-hidden="true">↗</span></Link>
      </div>
    </section>
    <footer className="shell site-footer"><Link className="wordmark" href="/">twiggy<span className="wordmark-accent">genie.</span></Link><Link href="/orders">Orders</Link><Link href="/settings">Settings</Link></footer>
  </main>;
}
