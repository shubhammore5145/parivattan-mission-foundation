import { useState, useEffect, useRef, FormEvent, ChangeEvent } from "react";
import {
  LANGUAGE_COURSES,
  LanguageCourse,
  CourseLevel,
  BatchSchedule,
  getBatchSeatsInfo,
  incrementBatchEnrollment,
  recalculateBatchSeatsFromAdmissions,
} from "@/data/languageCoursesData";
import { CountryFlagIcon } from "@/components/common/CountryFlagIcon";
import {
  User,
  Phone,
  Mail,
  GraduationCap,
  Building2,
  MapPin,
  Clock,
  Calendar,
  ShieldCheck,
  CheckCircle2,
  FileCheck,
  ArrowRight,
  Info,
  LoaderCircle,
  Download,
  RotateCcw,
  Camera,
  Upload,
  FileText,
  Award,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { createAdmission } from "@/lib/supabase-admin";
import { sendCourseAdmissionEmail } from "@/lib/courseEmailService";
import { syncAdmissionToStudentPortal, generateStudentPRN } from "@/lib/student-auth";
import { getRazorpayKeyId, loadRazorpay } from "@/lib/razorpay";
import { printElement } from "@/lib/printUtils";
import { checkCooldown, recordSubmission, getCooldownMessage } from "@/lib/clientRateLimit";

interface RegistrationFormProps {
  initialLanguage?: string;
  initialLevel?: string;
  initialBatch?: string;
  onSuccess?: (registrationData: any) => void;
}

interface FileUploadData {
  name: string;
  size: string;
  dataUrl: string;
  type: string;
}

const emptyUploadData: FileUploadData = {
  name: "",
  size: "",
  dataUrl: "",
  type: "",
};

const formatFileSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export default function RegistrationForm({
  initialLanguage = "Japanese",
  initialLevel,
  initialBatch,
  onSuccess,
}: RegistrationFormProps) {
  // Form fields
  const [fullName, setFullName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [emailAddress, setEmailAddress] = useState("");

  // Course selections
  const [selectedLanguageName, setSelectedLanguageName] = useState(initialLanguage);
  const currentLanguage: LanguageCourse =
    LANGUAGE_COURSES.find(
      (c) => c.name.toLowerCase().includes(selectedLanguageName.toLowerCase())
    ) || LANGUAGE_COURSES[0];

  const [selectedLevelId, setSelectedLevelId] = useState(
    initialLevel || currentLanguage.levels[0].id
  );

  // Update selected level when language changes
  useEffect(() => {
    const defaultLevel = currentLanguage.levels[0];
    if (!currentLanguage.levels.some((l) => l.id === selectedLevelId)) {
      setSelectedLevelId(defaultLevel.id);
    }
  }, [selectedLanguageName, currentLanguage]);

  const activeLevel: CourseLevel =
    currentLanguage.levels.find((l) => l.id === selectedLevelId) ||
    currentLanguage.levels[0];

  const [selectedBatchId, setSelectedBatchId] = useState(
    activeLevel.batches[0]?.id || ""
  );

  useEffect(() => {
    if (activeLevel.batches.length > 0) {
      if (!activeLevel.batches.some((b) => b.id === selectedBatchId)) {
        setSelectedBatchId(activeLevel.batches[0].id);
      }
    }
  }, [activeLevel]);

  const activeBatch: BatchSchedule | undefined = activeLevel.batches.find(
    (b) => b.id === selectedBatchId
  ) || activeLevel.batches[0];

  // Re-read live seats when an admission is placed or admin updates capacity
  const [seatsRefreshKey, setSeatsRefreshKey] = useState(0);
  useEffect(() => {
    const handleUpdate = () => setSeatsRefreshKey((k) => k + 1);
    window.addEventListener("batch-seats-updated", handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener("batch-seats-updated", handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  const activeBatchSeats = activeBatch
    ? getBatchSeatsInfo(activeBatch.id)
    : { totalSeats: 30, enrolled: 0, remainingSeats: 30, isFull: false };

  // Preferred timing field
  const [preferredTiming, setPreferredTiming] = useState(activeBatch?.time || "");
  useEffect(() => {
    if (activeBatch) {
      setPreferredTiming(activeBatch.time);
    }
  }, [activeBatch]);

  // Student / Applicant details
  const [education, setEducation] = useState("");
  const [collegeName, setCollegeName] = useState("");
  const [address, setAddress] = useState("");

  // Required Document Uploads
  const [photoFile, setPhotoFile] = useState<FileUploadData>(emptyUploadData);
  const [idProofFile, setIdProofFile] = useState<FileUploadData>(emptyUploadData);
  const [educationProofFile, setEducationProofFile] = useState<FileUploadData>(emptyUploadData);
  const [casteCertFile, setCasteCertFile] = useState<FileUploadData>(emptyUploadData);

  const handleDocUpload = (
    e: ChangeEvent<HTMLInputElement>,
    setter: (d: FileUploadData) => void,
    label: string
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1 * 1024 * 1024) {
      toast.error(`${label} size must be less than 1MB.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setter({
        name: file.name,
        size: formatFileSize(file.size),
        dataUrl: reader.result as string,
        type: file.type,
      });
      toast.success(`${label} uploaded successfully!`);
    };
    reader.onerror = () => {
      toast.error(`Failed to read ${label}. Please try again.`);
    };
    reader.readAsDataURL(file);
  };

  // Agreement Checkboxes (Sections 9 & 10)
  const [agreeRulesAndPolicy, setAgreeRulesAndPolicy] = useState(false);
  const [agreeRulesOnly, setAgreeRulesOnly] = useState(false);

  // State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submissionLockedRef = useRef(false);
  const [submittedData, setSubmittedData] = useState<any | null>(null);

  // Fee calculation
  const courseFee = activeLevel.courseFee;
  const securityDeposit = activeLevel.securityDeposit;
  const platformFee = activeLevel.platformFee ?? 100;
  const totalAmount = courseFee + securityDeposit + platformFee;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (isSubmitting || submissionLockedRef.current) {
      return;
    }

    if (!fullName.trim()) {
      toast.error("Please enter your Full Name.");
      return;
    }
    if (!mobileNumber.trim() || mobileNumber.replace(/\D/g, "").length < 10) {
      toast.error("Please enter a valid 10-digit Mobile Number.");
      return;
    }
    if (!emailAddress.trim() || !emailAddress.includes("@")) {
      toast.error("Please enter a valid Email Address.");
      return;
    }
    if (!education.trim()) {
      toast.error("Please specify your current Educational Qualification.");
      return;
    }
    if (!collegeName.trim()) {
      toast.error("Please specify your College or Institute Name.");
      return;
    }
    if (!address.trim()) {
      toast.error("Please provide your Address or City.");
      return;
    }
    if (!photoFile.dataUrl) {
      toast.error("Please upload your Passport Photograph.");
      return;
    }
    if (!idProofFile.dataUrl) {
      toast.error("Please upload your Identity Proof (Aadhaar / Voter ID / PAN).");
      return;
    }
    if (!educationProofFile.dataUrl) {
      toast.error("Please upload your Marksheet / Education Proof.");
      return;
    }
    if (!agreeRulesOnly) {
      toast.error("Please read and agree to the Rules & Regulations.");
      return;
    }
    if (!agreeRulesAndPolicy) {
      toast.error("Please agree to the Rules & Regulations and Privacy Policy.");
      return;
    }

    if (activeBatchSeats.isFull) {
      toast.error(`Admissions are currently full for ${activeBatch?.name}. Please select an alternate batch or timing.`);
      return;
    }

    // Rate limiting cooldown protection (15 seconds between submissions)
    const cooldown = checkCooldown("course_registration", 15);
    if (!cooldown.allowed) {
      toast.warning(getCooldownMessage(cooldown.remainingSeconds, "Course Registration"));
      return;
    }

    recordSubmission("course_registration");
    submissionLockedRef.current = true;
    setIsSubmitting(true);
    const registrationId = `REG-${Date.now().toString().slice(-6)}`;
    const studentPrn = generateStudentPRN();

    const payload = {
      id: registrationId,
      prn: studentPrn,
      fullName: fullName.trim(),
      mobileNumber: mobileNumber.trim(),
      emailAddress: emailAddress.trim(),
      language: currentLanguage.name,
      level: activeLevel.level,
      batch: activeBatch?.name || "Standard Batch",
      batchId: activeBatch?.id,
      batch_id: activeBatch?.id,
      preferredTiming: preferredTiming || activeBatch?.time,
      days: activeBatch?.days || "As scheduled",
      duration: activeLevel.duration,
      education: education.trim(),
      collegeName: collegeName.trim(),
      address: address.trim(),
      courseFee,
      securityDeposit,
      platformFee,
      totalAmount,
      refundCondition: activeLevel.refundCondition,
      registeredAt: new Date().toISOString(),
      status: "Confirmed",
    };

    // Save pending intent locally so data is not lost if user refreshes
    try {
      const existing = JSON.parse(
        localStorage.getItem("parivattan_course_registrations") || "[]"
      );
      localStorage.setItem(
        "parivattan_course_registrations",
        JSON.stringify([{ ...payload, status: "Pending Payment" }, ...existing])
      );
    } catch (locErr) {
      console.warn("Local storage save notice:", locErr);
    }

    // Razorpay Payment Flow - Payment is strictly mandatory before confirmation or email
    try {
      await loadRazorpay();
      const keyId = getRazorpayKeyId() || "rzp_live_Tlq7NGeKnZ2WlX";

      if (!window.Razorpay) {
        throw new Error("Razorpay payment gateway unavailable. Please check your network connection.");
      }

      const options = {
        key: keyId,
        amount: totalAmount * 100, // in paise
        currency: "INR",
        name: "Parivattan Mission Foundation",
        description: `Admission: ${currentLanguage.name} (${activeLevel.level}) - ${activeBatch?.name || "Standard Batch"}`,
        image: "/img/parivattanE.png",
        prefill: {
          name: fullName.trim(),
          email: emailAddress.trim(),
          contact: mobileNumber.trim(),
        },
        notes: {
          prn: studentPrn,
          student_name: fullName.trim(),
          student_email: emailAddress.trim(),
          student_phone: mobileNumber.trim(),
          course: `${currentLanguage.name} (${activeLevel.level}) - ${activeBatch?.name || "Standard Batch"}`,
        },
        theme: {
          color: "#b5623b",
        },
        handler: async (response: any) => {
          if (!response?.razorpay_payment_id) {
            submissionLockedRef.current = false;
            setIsSubmitting(false);
            toast.error("Payment verification failed. No transaction reference received.");
            return;
          }
          await completeConfirmedRegistration(payload, response.razorpay_payment_id, studentPrn);
        },
        modal: {
          ondismiss: () => {
            submissionLockedRef.current = false;
            setIsSubmitting(false);
            toast.info("Payment window was closed. Admission fee has not been received.");
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err: any) {
      console.error("Razorpay initiation error:", err);
      submissionLockedRef.current = false;
      setIsSubmitting(false);
      toast.error("Payment gateway could not be loaded. Please disable popup blockers and try again.");
    }
  };

  const completeConfirmedRegistration = async (
    payload: any,
    paymentId: string,
    studentPrn: string
  ) => {
    try {
      // Decrement seats intake immediately
      if (activeBatch?.id) {
        incrementBatchEnrollment(activeBatch.id);
      }

      // Store in admissions records for database compatibility (MongoDB Atlas + Supabase)
      await createAdmission({
        name: payload.fullName,
        email: payload.emailAddress,
        phone: payload.mobileNumber,
        education: payload.education,
        college_name: payload.collegeName,
        address: payload.address,
        photo: photoFile.dataUrl,
        photo_name: photoFile.name,
        identity_proof: idProofFile.dataUrl,
        identity_proof_name: idProofFile.name,
        education_proof: educationProofFile.dataUrl,
        education_proof_name: educationProofFile.name,
        caste_certificate: casteCertFile.dataUrl || undefined,
        caste_certificate_name: casteCertFile.name || undefined,
        program: `${payload.language} (${payload.level}) - ${payload.batch}`,
        message: `Batch ID: ${activeBatch?.id || ""} | PRN: ${studentPrn} | Payment ID: ${paymentId} | Timing: ${payload.preferredTiming} | Duration: ${payload.duration} | Total Fee: ₹${payload.totalAmount}`,
        amount: payload.totalAmount,
        payment_id: paymentId,
        batchId: activeBatch?.id,
        batch_id: activeBatch?.id,
        status: "completed",
      });

      // Sync into Student Portal & Supabase cloud database
      try {
        await syncAdmissionToStudentPortal({
          fullName: payload.fullName,
          email: payload.emailAddress,
          phone: payload.mobileNumber,
          courseTitle: `${payload.language} (${payload.level})`,
          courseCode: `PFLS-${payload.language.slice(0, 2).toUpperCase()}-${payload.level}`,
          school: "Parivattan Foreign Language School",
          batchPreference: `${payload.batch} (${payload.preferredTiming})`,
          amount: payload.totalAmount,
          paymentId: paymentId,
          education: payload.education,
          collegeName: payload.collegeName,
          address: payload.address,
          photoUrl: photoFile.dataUrl,
          photo_name: photoFile.name,
          identityProofUrl: idProofFile.dataUrl,
          identity_proof_name: idProofFile.name,
          marksheetUrl: educationProofFile.dataUrl,
          education_proof: educationProofFile.dataUrl,
          education_proof_name: educationProofFile.name,
          casteCertUrl: casteCertFile.dataUrl || undefined,
          caste_certificate: casteCertFile.dataUrl || undefined,
          caste_certificate_name: casteCertFile.name || undefined,
          existingPrn: studentPrn,
        });
      } catch (portalErr) {
        console.warn("Student portal sync notice:", portalErr);
      }

      // Recalculate batch intake map across all records
      try {
        recalculateBatchSeatsFromAdmissions();
      } catch {}

      // Automatically send course admission confirmation email to the student with await
      try {
        await sendCourseAdmissionEmail({
          studentName: payload.fullName,
          studentEmail: payload.emailAddress,
          courseName: `${payload.language} (${payload.level}) - ${payload.batch}`,
          phone: payload.mobileNumber,
          batch: payload.batch,
          timing: payload.preferredTiming,
          totalAmount: payload.totalAmount,
          registrationId: paymentId,
          prn: studentPrn,
        });
      } catch (emailErr) {
        console.warn("Email dispatch notice:", emailErr);
      }

      const confirmedPayload = { ...payload, paymentId, status: "Confirmed" };
      setSubmittedData(confirmedPayload);
      toast.success("Payment verified! Course Admission confirmed and receipt sent to your email.");
      if (onSuccess) onSuccess(confirmedPayload);
    } catch (err) {
      console.error("Admission completion error:", err);
      toast.error("Error finalizing admission. Please contact admin with Payment ID: " + paymentId);
    } finally {
      setIsSubmitting(false);
      submissionLockedRef.current = false;
    }
  };

  const resetForm = () => {
    submissionLockedRef.current = false;
    setIsSubmitting(false);
    setSubmittedData(null);
    setFullName("");
    setMobileNumber("");
    setEmailAddress("");
    setEducation("");
    setCollegeName("");
    setAddress("");
    setPhotoFile(emptyUploadData);
    setIdProofFile(emptyUploadData);
    setEducationProofFile(emptyUploadData);
    setCasteCertFile(emptyUploadData);
    setAgreeRulesAndPolicy(false);
    setAgreeRulesOnly(false);
  };

  const handlePrint = () => {
    printElement(
      "printable-registration-receipt",
      `Registration Confirmation - ${submittedData?.fullName || "Student"}`
    );
  };

  return (
    <div id="register" className="scroll-mt-24">
      {submittedData ? (
        /* Confirmation View (Requirement 9: Show a clear confirmation message) */
        <div id="printable-registration-receipt" className="rounded-3xl border-2 border-emerald-500/30 bg-white p-7 sm:p-10 shadow-xl max-w-3xl mx-auto">
          <div className="text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 shadow-xs">
              <FileCheck size={42} />
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 py-1 text-xs font-bold text-emerald-800 border border-emerald-200">
              <CheckCircle2 size={14} /> Registration Confirmed
            </span>
            <h2 className="mt-3 text-3xl font-serif font-bold text-[#24312d]">
              Registration Successful!
            </h2>
            <p className="mt-2 text-sm text-[#65706a]">
              Welcome to Parivattan Foreign Language School. Your registration details have been recorded.
            </p>
          </div>

          {/* Registration Receipt Card */}
          <div className="mt-8 rounded-2xl border border-[#e2e5dc] bg-[#fbfaf7] p-6 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#e2e5dc] pb-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#65706a]">
                  Registration Reference Number
                </p>
                <p className="font-mono text-lg font-bold text-[#b5623b]">
                  {submittedData.id}
                </p>
              </div>
              <div className="text-left sm:text-right text-xs text-[#65706a]">
                <p>Status: <strong className="text-emerald-700">Payment Pending Verification</strong></p>
                <p>{new Date(submittedData.registeredAt).toLocaleDateString("en-IN", { dateStyle: "long" })}</p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-[#65706a]">Applicant Full Name</p>
                <p className="font-bold text-[#24312d] text-sm mt-0.5">{submittedData.fullName}</p>
              </div>
              <div>
                <p className="text-[#65706a]">Contact Details</p>
                <p className="font-semibold text-[#24312d] mt-0.5">{submittedData.mobileNumber} • {submittedData.emailAddress}</p>
              </div>
              <div>
                <p className="text-[#65706a]">Selected Course & Level</p>
                <p className="font-bold text-[#24312d] text-sm mt-0.5">
                  {submittedData.language} – Level {submittedData.level}
                </p>
              </div>
              <div>
                <p className="text-[#65706a]">Batch & Timing</p>
                <p className="font-semibold text-[#24312d] mt-0.5">
                  {submittedData.batch} ({submittedData.preferredTiming})
                </p>
                <p className="text-[11px] text-[#65706a]">{submittedData.days}</p>
              </div>
            </div>

            {/* Fee Breakdown Confirmation */}
            <div className="mt-5 rounded-xl bg-white border border-[#e2e5dc] p-4 text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-[#65706a]">Course Fee</span>
                <span className="font-bold text-[#24312d]">₹{submittedData.courseFee.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#65706a]">Security Deposit</span>
                <span className="font-bold text-[#b5623b]">
                  {submittedData.securityDeposit > 0
                    ? `₹${submittedData.securityDeposit.toLocaleString("en-IN")} (Refundable)`
                    : "₹0 (Not Applicable)"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#65706a]">Platform Handling Fee</span>
                <span className="font-bold text-[#24312d]">
                  ₹{(submittedData.platformFee ?? 100).toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#f1f3ed] pt-2 font-bold text-sm">
                <span className="text-[#24312d]">Total Payable Amount</span>
                <span className="text-base font-serif text-[#24312d]">₹{submittedData.totalAmount.toLocaleString("en-IN")}</span>
              </div>
            </div>

            {submittedData.securityDeposit > 0 && (
              <div className="mt-4 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-[11px] text-emerald-950 flex items-start gap-2">
                <Info size={14} className="shrink-0 text-emerald-700 mt-0.5" />
                <span>
                  <strong>Refund Condition:</strong> {submittedData.refundCondition}
                </span>
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 no-print">
            <button
              type="button"
              onClick={handlePrint}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#24312d] px-6 py-3 text-xs sm:text-sm font-bold text-white hover:bg-[#b5623b] transition"
            >
              <Download size={15} />
              <span>Print / Download Confirmation</span>
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#d9ddd4] bg-white px-5 py-3 text-xs sm:text-sm font-semibold text-[#24312d] hover:bg-[#fbfaf7] transition"
            >
              <RotateCcw size={14} />
              <span>New Registration</span>
            </button>
            <Link
              to="/rules"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#d9ddd4] bg-white px-5 py-3 text-xs sm:text-sm font-semibold text-[#65706a] hover:text-[#24312d] transition"
            >
              <span>View Rules & Regulations</span>
            </Link>
          </div>
        </div>
      ) : (
        /* The Registration Form (Requirement 9) */
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-[#e2e5dc] bg-white p-6 sm:p-10 shadow-lg"
        >
          <div className="border-b border-[#f1f3ed] pb-6 mb-8">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#b5623b]/10 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-[#b5623b]">
              <GraduationCap size={14} /> Course Registration
            </div>
            <h2 className="mt-3 text-2xl sm:text-3xl font-serif font-bold text-[#24312d]">
              Register for Your Language Course
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-[#65706a]">
              Please fill in your applicant details, select your language, level, and preferred batch.
            </p>
          </div>

          <div className="space-y-6">
            {/* 1. Personal Details */}
            <div className="space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-[#24312d] flex items-center gap-2">
                <User size={16} className="text-[#b5623b]" />
                1. Student / Applicant Details
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Full Name */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#24312d] mb-1.5">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your complete legal name"
                    className="w-full rounded-xl border border-[#d5d9cf] bg-[#fbfaf7] py-2.5 px-3.5 text-sm focus:border-[#b5623b] focus:bg-white focus:outline-none transition"
                  />
                </div>

                {/* Mobile Number */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#24312d] mb-1.5">
                    Mobile Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full rounded-xl border border-[#d5d9cf] bg-[#fbfaf7] py-2.5 px-3.5 text-sm focus:border-[#b5623b] focus:bg-white focus:outline-none transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Email Address */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#24312d] mb-1.5">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={emailAddress}
                    onChange={(e) => setEmailAddress(e.target.value)}
                    placeholder="student@example.com"
                    className="w-full rounded-xl border border-[#d5d9cf] bg-[#fbfaf7] py-2.5 px-3.5 text-sm focus:border-[#b5623b] focus:bg-white focus:outline-none transition"
                  />
                </div>

                {/* Education */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#24312d] mb-1.5">
                    Educational Qualification <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={education}
                    onChange={(e) => setEducation(e.target.value)}
                    placeholder="e.g. 12th Pass, B.E., B.Com, Diploma"
                    className="w-full rounded-xl border border-[#d5d9cf] bg-[#fbfaf7] py-2.5 px-3.5 text-sm focus:border-[#b5623b] focus:bg-white focus:outline-none transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* College / Institute Name */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#24312d] mb-1.5">
                    College / Institute Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={collegeName}
                    onChange={(e) => setCollegeName(e.target.value)}
                    placeholder="Enter your current college or employer"
                    className="w-full rounded-xl border border-[#d5d9cf] bg-[#fbfaf7] py-2.5 px-3.5 text-sm focus:border-[#b5623b] focus:bg-white focus:outline-none transition"
                  />
                </div>

                {/* Residential Address / City */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#24312d] mb-1.5">
                    Address / City <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="City, State, Pin Code"
                    className="w-full rounded-xl border border-[#d5d9cf] bg-[#fbfaf7] py-2.5 px-3.5 text-sm focus:border-[#b5623b] focus:bg-white focus:outline-none transition"
                  />
                </div>
              </div>
            </div>

            {/* 2. Course & Batch Selection */}
            <div className="border-t border-[#f1f3ed] pt-6 space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-[#24312d] flex items-center gap-2">
                <Calendar size={16} className="text-[#b5623b]" />
                2. Course, Level & Batch Selection
              </h3>

              {/* Language Selection */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#24312d] mb-1.5">
                  Select Language <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {LANGUAGE_COURSES.map((course) => {
                    const isSelected =
                      selectedLanguageName.toLowerCase() === course.id.toLowerCase() ||
                      selectedLanguageName.toLowerCase().includes(course.id.toLowerCase());
                    return (
                      <button
                        key={course.id}
                        type="button"
                        onClick={() => setSelectedLanguageName(course.name)}
                        className={`flex items-center gap-2 rounded-xl p-3 text-left transition border ${
                          isSelected
                            ? "border-[#b5623b] bg-white ring-2 ring-[#b5623b]/20 shadow-xs"
                            : "border-[#e2e5dc] bg-[#fbfaf7] hover:border-[#b5623b]"
                        }`}
                      >
                        <CountryFlagIcon courseId={course.id} size="md" />
                        <div>
                          <p className="text-xs font-course font-black text-[#24312d] leading-none">
                            {course.name.replace(" Language", "")}
                          </p>
                          <p className="text-[10px] font-course font-semibold text-[#65706a] mt-0.5">{course.levelsSummary}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Level Selection */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#24312d] mb-1.5 font-sans">
                  Select Level ({currentLanguage.name}) <span className="text-red-500">*</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {currentLanguage.levels.map((lvl) => {
                    const isSelected = lvl.id === selectedLevelId;
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => setSelectedLevelId(lvl.id)}
                        className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition border cursor-pointer font-course ${
                          isSelected
                            ? "bg-[#24312d] text-white border-[#24312d] shadow-sm"
                            : "bg-[#fbfaf7] text-[#65706a] border-[#e2e5dc] hover:border-[#b5623b]"
                        }`}
                      >
                        <span className="font-extrabold">{lvl.level}</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                          isSelected ? "bg-white/20 text-white" : "bg-[#eef0e8] text-[#65706a]"
                        }`}>
                          {lvl.proficiency ? `${lvl.proficiency} · ${lvl.duration}` : lvl.duration}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Batch & Timing Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Select Batch */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#24312d] mb-1.5">
                    Select Batch <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={selectedBatchId}
                    onChange={(e) => setSelectedBatchId(e.target.value)}
                    className="w-full rounded-xl border border-[#d5d9cf] bg-[#fbfaf7] py-2.5 px-3.5 text-sm focus:border-[#b5623b] focus:bg-white focus:outline-none transition"
                  >
                    {activeLevel.batches.map((b) => {
                      const s = getBatchSeatsInfo(b.id);
                      return (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.days}) {s.isFull ? "— [ADMISSION FULL (0 Left)]" : `— [${s.remainingSeats} Seats Remaining / ${s.totalSeats}]`}
                        </option>
                      );
                    })}
                  </select>
                  {activeBatch && (
                    <div className="mt-2 flex items-center justify-between text-xs">
                      <span className={`px-2.5 py-1 rounded-full font-bold text-[11px] ${
                        activeBatchSeats.isFull
                          ? "bg-red-100 text-red-800 border border-red-200"
                          : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      }`}>
                        {activeBatchSeats.isFull
                          ? "Admission Full (0 Seats Left)"
                          : `Seats Remaining: ${activeBatchSeats.remainingSeats} / ${activeBatchSeats.totalSeats}`}
                      </span>
                    </div>
                  )}
                </div>

                {/* Preferred Timing */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#24312d] mb-1.5">
                    Preferred Timing <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={preferredTiming}
                      onChange={(e) => setPreferredTiming(e.target.value)}
                      placeholder="e.g. 10:00 AM – 11:30 AM or 7:00 PM – 8:30 PM"
                      className="w-full rounded-xl border border-[#d5d9cf] bg-[#fbfaf7] py-2.5 px-3.5 text-sm font-mono focus:border-[#b5623b] focus:bg-white focus:outline-none transition"
                    />
                    <Clock size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#65706a]" />
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Required Verification Documents */}
            <div className="border-t border-[#f1f3ed] pt-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#24312d] flex items-center gap-2">
                  <FileCheck size={16} className="text-[#b5623b]" />
                  3. Required Verification Documents
                </h3>
                <span className="text-[11px] font-medium text-[#65706a]">
                  Accepted: JPG, PNG or PDF (Max 1MB per file)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* 1. Passport Photo */}
                <div className="rounded-2xl border-2 border-dashed border-[#d5d9cf] bg-[#fbfaf7] p-4 flex flex-col justify-between hover:border-[#b5623b]/50 transition">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#24312d]">
                      <Camera size={15} className="text-[#b5623b]" />
                      Passport Photo <span className="text-red-500">*</span>
                    </span>
                    <span className="rounded bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700 border border-red-200">
                      Required
                    </span>
                  </div>
                  {photoFile.name ? (
                    <div className="mt-3 flex items-center justify-between bg-white p-2.5 rounded-xl border border-[#e2e5dc]">
                      <div className="truncate mr-2">
                        <p className="text-xs font-bold text-emerald-800 truncate">✓ {photoFile.name}</p>
                        <p className="text-[10px] text-[#65706a]">{photoFile.size}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPhotoFile(emptyUploadData)}
                        className="text-red-500 hover:text-red-700 shrink-0 p-1 cursor-pointer"
                      >
                        <X size={15} />
                      </button>
                    </div>
                  ) : (
                    <label className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-white border border-[#d5d9cf] py-2.5 text-xs font-bold text-[#24312d] hover:border-[#b5623b] hover:text-[#b5623b] cursor-pointer transition shadow-2xs">
                      <Upload size={14} className="text-[#b5623b]" />
                      <span>Upload Passport Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleDocUpload(e, setPhotoFile, "Passport Photograph")}
                      />
                    </label>
                  )}
                </div>

                {/* 2. Identity Proof */}
                <div className="rounded-2xl border-2 border-dashed border-[#d5d9cf] bg-[#fbfaf7] p-4 flex flex-col justify-between hover:border-[#b5623b]/50 transition">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#24312d]">
                      <ShieldCheck size={15} className="text-[#b5623b]" />
                      Identity Proof (Aadhaar/PAN) <span className="text-red-500">*</span>
                    </span>
                    <span className="rounded bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700 border border-red-200">
                      Required
                    </span>
                  </div>
                  {idProofFile.name ? (
                    <div className="mt-3 flex items-center justify-between bg-white p-2.5 rounded-xl border border-[#e2e5dc]">
                      <div className="truncate mr-2">
                        <p className="text-xs font-bold text-emerald-800 truncate">✓ {idProofFile.name}</p>
                        <p className="text-[10px] text-[#65706a]">{idProofFile.size}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIdProofFile(emptyUploadData)}
                        className="text-red-500 hover:text-red-700 shrink-0 p-1 cursor-pointer"
                      >
                        <X size={15} />
                      </button>
                    </div>
                  ) : (
                    <label className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-white border border-[#d5d9cf] py-2.5 text-xs font-bold text-[#24312d] hover:border-[#b5623b] hover:text-[#b5623b] cursor-pointer transition shadow-2xs">
                      <Upload size={14} className="text-[#b5623b]" />
                      <span>Upload ID Proof</span>
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        className="hidden"
                        onChange={(e) => handleDocUpload(e, setIdProofFile, "Identity Proof")}
                      />
                    </label>
                  )}
                </div>

                {/* 3. Marksheet / Education Proof */}
                <div className="rounded-2xl border-2 border-dashed border-[#d5d9cf] bg-[#fbfaf7] p-4 flex flex-col justify-between hover:border-[#b5623b]/50 transition">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#24312d]">
                      <FileText size={15} className="text-[#b5623b]" />
                      Marksheet / Education Proof <span className="text-red-500">*</span>
                    </span>
                    <span className="rounded bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700 border border-red-200">
                      Required
                    </span>
                  </div>
                  {educationProofFile.name ? (
                    <div className="mt-3 flex items-center justify-between bg-white p-2.5 rounded-xl border border-[#e2e5dc]">
                      <div className="truncate mr-2">
                        <p className="text-xs font-bold text-emerald-800 truncate">✓ {educationProofFile.name}</p>
                        <p className="text-[10px] text-[#65706a]">{educationProofFile.size}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEducationProofFile(emptyUploadData)}
                        className="text-red-500 hover:text-red-700 shrink-0 p-1 cursor-pointer"
                      >
                        <X size={15} />
                      </button>
                    </div>
                  ) : (
                    <label className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-white border border-[#d5d9cf] py-2.5 text-xs font-bold text-[#24312d] hover:border-[#b5623b] hover:text-[#b5623b] cursor-pointer transition shadow-2xs">
                      <Upload size={14} className="text-[#b5623b]" />
                      <span>Upload Marksheet / Proof</span>
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        className="hidden"
                        onChange={(e) => handleDocUpload(e, setEducationProofFile, "Education Proof")}
                      />
                    </label>
                  )}
                </div>

                {/* 4. Caste Certificate (Optional) */}
                <div className="rounded-2xl border-2 border-dashed border-[#d5d9cf] bg-[#fbfaf7] p-4 flex flex-col justify-between hover:border-[#b5623b]/50 transition">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#24312d]">
                      <Award size={15} className="text-[#b5623b]" />
                      Caste Certificate
                    </span>
                    <span className="rounded bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-600 border border-stone-200">
                      Optional
                    </span>
                  </div>
                  {casteCertFile.name ? (
                    <div className="mt-3 flex items-center justify-between bg-white p-2.5 rounded-xl border border-[#e2e5dc]">
                      <div className="truncate mr-2">
                        <p className="text-xs font-bold text-emerald-800 truncate">✓ {casteCertFile.name}</p>
                        <p className="text-[10px] text-[#65706a]">{casteCertFile.size}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCasteCertFile(emptyUploadData)}
                        className="text-red-500 hover:text-red-700 shrink-0 p-1 cursor-pointer"
                      >
                        <X size={15} />
                      </button>
                    </div>
                  ) : (
                    <label className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-white border border-[#d5d9cf] py-2.5 text-xs font-bold text-[#24312d] hover:border-[#b5623b] hover:text-[#b5623b] cursor-pointer transition shadow-2xs">
                      <Upload size={14} className="text-[#b5623b]" />
                      <span>Upload Caste Certificate</span>
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        className="hidden"
                        onChange={(e) => handleDocUpload(e, setCasteCertFile, "Caste Certificate")}
                      />
                    </label>
                  )}
                </div>
              </div>
            </div>

            {/* 4. Payment Confirmation Breakdown (Requirement 9 & 8) */}
            <div className="border-t border-[#f1f3ed] pt-6 space-y-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-[#24312d] flex items-center gap-2">
                <ShieldCheck size={16} className="text-[#b5623b]" />
                4. Payment Confirmation
              </h3>

              <div className="rounded-2xl border border-[#e2e5dc] bg-[#fbfaf7] p-5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#65706a]">Course:</span>
                  <span className="font-bold text-[#24312d]">
                    {currentLanguage.name} – {activeLevel.level} ({activeLevel.duration})
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#65706a]">Schedule:</span>
                  <span className="font-medium text-[#24312d]">
                    {activeBatch?.days} • {preferredTiming}
                  </span>
                </div>

                <div className="border-t border-[#eef0e8] pt-2 flex items-center justify-between text-xs">
                  <span className="text-[#65706a]">Course Fee</span>
                  <span className="font-bold text-[#24312d]">
                    ₹{courseFee.toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#65706a]">Security Deposit</span>
                  {securityDeposit > 0 ? (
                    <span className="font-bold text-[#b5623b]">
                      ₹{securityDeposit.toLocaleString("en-IN")} (Refundable)
                    </span>
                  ) : (
                    <span className="text-[#65706a]">₹0 (Not Applicable)</span>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#65706a]">Platform Handling Fee</span>
                  {platformFee > 0 ? (
                    <span className="font-bold text-[#24312d]">
                      ₹{platformFee.toLocaleString("en-IN")}
                    </span>
                  ) : (
                    <span className="font-semibold text-emerald-700">₹0 (Waived)</span>
                  )}
                </div>

                <div className="border-t border-[#e2e5dc] pt-2.5 flex items-center justify-between font-bold text-sm">
                  <span className="text-[#24312d] uppercase text-xs tracking-wider">
                    Total Amount Payable
                  </span>
                  <span className="text-xl font-serif text-[#24312d]">
                    ₹{totalAmount.toLocaleString("en-IN")}
                  </span>
                </div>

                {activeLevel.hasSecurityDeposit && (
                  <p className="text-[11px] text-emerald-800 italic pt-1 border-t border-[#eef0e8]">
                    * {activeLevel.refundCondition}
                  </p>
                )}
              </div>
            </div>

            {/* 4. Agreement Checkboxes (Sections 9 & 10) */}
            <div className="border-t border-[#f1f3ed] pt-6 space-y-3.5">
              {/* Checkbox 1: Rules & Regulations (Section 10) */}
              <label className="flex items-start gap-3 cursor-pointer group">
                <input
                  type="checkbox"
                  required
                  checked={agreeRulesOnly}
                  onChange={(e) => setAgreeRulesOnly(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-gray-300 text-[#b5623b] focus:ring-[#b5623b]"
                />
                <span className="text-xs text-[#24312d] leading-relaxed">
                  I have read and agree to the{" "}
                  <Link
                    to="/rules"
                    target="_blank"
                    className="font-bold text-[#b5623b] hover:underline"
                  >
                    Rules & Regulations
                  </Link>
                  . (Includes non-transferability, attendance criteria, and exam-based security deposit refund terms).
                </span>
              </label>

              {/* Checkbox 2: Rules & Privacy Policy (Section 9) */}
              <label className="flex items-start gap-3 cursor-pointer group">
                <input
                  type="checkbox"
                  required
                  checked={agreeRulesAndPolicy}
                  onChange={(e) => setAgreeRulesAndPolicy(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-gray-300 text-[#b5623b] focus:ring-[#b5623b]"
                />
                <span className="text-xs text-[#24312d] leading-relaxed">
                  I agree to the{" "}
                  <Link
                    to="/rules"
                    target="_blank"
                    className="font-bold text-[#b5623b] hover:underline"
                  >
                    Rules & Regulations
                  </Link>{" "}
                  and{" "}
                  <Link
                    to="/privacy-policy"
                    target="_blank"
                    className="font-bold text-[#b5623b] hover:underline"
                  >
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting || submissionLockedRef.current || activeBatchSeats.isFull}
              className={`w-full mt-4 flex items-center justify-center gap-2 rounded-xl py-4 text-sm font-bold text-white shadow-md transition ${
                isSubmitting || submissionLockedRef.current
                  ? "bg-amber-850/80 cursor-not-allowed opacity-75 pointer-events-none"
                  : activeBatchSeats.isFull
                  ? "bg-gray-400 cursor-not-allowed opacity-75"
                  : "bg-[#b5623b] hover:bg-[#954b2c] hover:shadow-lg cursor-pointer"
              }`}
            >
              {isSubmitting || submissionLockedRef.current ? (
                <>
                  <LoaderCircle size={18} className="animate-spin" />
                  <span>Processing Registration... Please wait...</span>
                </>
              ) : (
                <>
                  <span>Pay ₹{totalAmount.toLocaleString("en-IN")} & Complete Admission</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>

            <p className="text-center text-[11px] text-[#65706a]">
              Official admission confirmation and receipt will be issued immediately upon verified payment.
            </p>
          </div>
        </form>
      )}
    </div>
  );
}
