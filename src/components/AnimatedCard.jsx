import { motion } from "framer-motion";

export default function AnimatedCard({ children, delay = 0, className = "", ...props }) {
  return (
    <motion.section
      className={`glass-card ${className}`.trim()}
      initial={{ opacity: 0, y: 26, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -4, scale: 1.01 }}
      {...props}
    >
      {children}
    </motion.section>
  );
}
