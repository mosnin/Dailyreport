"use client";

import { motion } from "motion/react";
import { Pressable } from "./button";
import { Form } from "./fields";

export const MotionButton = motion.create(Pressable);
export const MotionForm = motion.create(Form);
