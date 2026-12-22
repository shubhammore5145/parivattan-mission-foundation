import { useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { syncCoursesFromCloud } from "@/lib/courses-sync";
import Index from "./pages/Index";
import AdminLogin from "./pages/AdminLogin";
import AdminDashboard from "./pages/AdminDashboard";
import NotFound from "./pages/NotFound";
import ContentPage from "./pages/ContentPage";
import AdmissionsPage from "./pages/AdmissionsPage";
import DonationCheckoutPage from "./pages/DonationCheckoutPage";
import { LiveVisitorsProvider } from "@/context/LiveVisitorsContext";

import CoursesPage from "./pages/CoursesPage";
import CourseDetailPage from "./pages/CourseDetailPage";
import RegistrationPage from "./pages/RegistrationPage";
import RulesPage from "./pages/RulesPage";
import PrivacyPolicyPage from "./pages/PrivacyPolicyPage";
import ContactPage from "./pages/ContactPage";
import StudentPortalPage from "./pages/StudentPortalPage";
import SchedulePage from "./pages/SchedulePage";
import GalleryPage from "./pages/GalleryPage";
import ScrollToTop from "@/components/common/ScrollToTop";
import { FloatingWhatsAppButton } from "@/components/common/FloatingWhatsAppButton";

const App = () => {
  useEffect(() => {
    syncCoursesFromCloud().catch(() => {});
  }, []);

  return (
    <TooltipProvider>
    <Toaster />
    <Sonner />
    <LiveVisitorsProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/home" element={<Navigate to="/" replace />} />
          <Route path="/admissions" element={<AdmissionsPage />} />
          <Route path="/donate" element={<DonationCheckoutPage />} />
          <Route path="/courses" element={<CoursesPage />} />
          <Route path="/courses/:courseId" element={<CourseDetailPage />} />
          <Route path="/register" element={<Navigate to="/admissions#admission-form" replace />} />
          <Route path="/apply" element={<Navigate to="/admissions#admission-form" replace />} />
          <Route path="/enroll" element={<Navigate to="/admissions#admission-form" replace />} />
          <Route path="/registration" element={<RegistrationPage />} />
          <Route path="/rules" element={<RulesPage />} />
          <Route path="/rules-and-regulations" element={<RulesPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          
          {/* Student Dedicated Features & Modules */}
          <Route path="/study-materials" element={<Navigate to="/student" replace />} />
          <Route path="/materials" element={<Navigate to="/student" replace />} />
          <Route path="/notes" element={<Navigate to="/student" replace />} />
          <Route path="/student/study-materials" element={<Navigate to="/student" replace />} />
          <Route path="/student/materials" element={<Navigate to="/student" replace />} />

          <Route path="/schedule" element={<SchedulePage />} />
          <Route path="/timetable" element={<SchedulePage />} />
          <Route path="/student/schedule" element={<SchedulePage />} />
          <Route path="/student/timetable" element={<SchedulePage />} />

          <Route path="/quizzes" element={<Navigate to="/student" replace />} />
          <Route path="/quiz" element={<Navigate to="/student" replace />} />
          <Route path="/practice-quizzes" element={<Navigate to="/student" replace />} />
          <Route path="/student/quizzes" element={<Navigate to="/student" replace />} />
          <Route path="/student/practice-quizzes" element={<Navigate to="/student" replace />} />

          <Route path="/login" element={<StudentPortalPage />} />
          <Route path="/student/login" element={<StudentPortalPage />} />
          <Route path="/student" element={<StudentPortalPage />} />
          <Route path="/student/*" element={<StudentPortalPage />} />
          <Route path="/student-portal" element={<StudentPortalPage />} />
          <Route path="/student-section" element={<StudentPortalPage />} />
          
          <Route path="/about" element={<ContentPage />} />
          <Route path="/team" element={<ContentPage />} />
          <Route path="/our-team" element={<ContentPage />} />
          <Route path="/initiatives" element={<ContentPage />} />
          <Route path="/campaign" element={<Navigate to="/" replace />} />
          <Route path="/campaigns" element={<ContentPage />} />
          <Route path="/story" element={<ContentPage />} />
          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="/photo-gallery" element={<GalleryPage />} />
          <Route path="/photos" element={<GalleryPage />} />
          <Route path="/blogs" element={<ContentPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/contact-us" element={<ContactPage />} />
          <Route path="/admin" element={<AdminLogin />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/parivattan-admin/login/kishor" element={<AdminLogin />} />
          <Route path="/parivattan-admin/dashboard" element={<AdminDashboard />} />
    
          <Route path="*" element={<NotFound />} />
        </Routes>
        <FloatingWhatsAppButton />
      </BrowserRouter>
    </LiveVisitorsProvider>
  </TooltipProvider>
  );
};

export default App;
