import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const ApplicationSchema = z.object({
  fullName: z.string().min(1),
  email: z.string().email(),
  phone: z.string().min(5),
  jobTitle: z.string(),
  resumeUrl: z.string().url().or(z.literal("")), // the resume is optional on the form
  message: z.string().optional(),
});

export const submitCareerApplication = createServerFn({ method: "POST" })
  .inputValidator((raw) => ApplicationSchema.parse(raw))
  .handler(async ({ data }) => {
    const { shouldBlockEmail } = await import("./spam-check.server");
    if (shouldBlockEmail("careers", { name: data.fullName })) return { success: true };
    const { notifyCareerApplication } = await import("./careers.server");
    await notifyCareerApplication(data);
    return { success: true };
  });
