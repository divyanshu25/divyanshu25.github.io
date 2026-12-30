import Navigation from "@/components/Navigation";
import Hero from "@/components/Hero";
import About from "@/components/About";
import Experience from "@/components/Experience";
import Projects from "@/components/Projects";
import Publications from "@/components/Publications";
import Blog from "@/components/Blog";
import Footer from "@/components/Footer";
import JsonLd from "@/components/JsonLd";
import { personLd } from "@/data/metadata";

export default function Home() {
  return (
    <div className="min-h-screen">
      <JsonLd data={{ "@context": "https://schema.org", "@type": "ProfilePage", mainEntity: personLd }} />
      <Navigation />
      <Hero />
      <About />
      <Publications />
      <Experience />
      <Projects />
      <Blog />
      <Footer />
    </div>
  );
}
