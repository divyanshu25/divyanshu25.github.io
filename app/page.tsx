import Navigation from "@/components/Navigation";
import Hero from "@/components/Hero";
import About from "@/components/About";
import Experience from "@/components/Experience";
import Projects from "@/components/Projects";
import SideProjects from "@/components/SideProjects";
import Publications from "@/components/Publications";
import Blog from "@/components/Blog";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <div className="min-h-screen">
      <Navigation />
      <Hero />
      <About />
      <Publications />
      <Experience />
      <Projects />
      <SideProjects />
      <Blog />
      <Footer />
    </div>
  );
}
