"use client"

import type React from "react"
import { createContext, useContext, useState, useEffect } from "react"

interface MissingField {
  field: string
  label: string
  tab: string
  section?: string
}

interface GlobalModalState {
  isOpen: boolean
  isMini: boolean
  currentDate: string
  missingFields: MissingField[]
  currentFieldIndex: number
  isSaving: boolean
  saveSuccess: boolean
}

interface GlobalModalContextType {
  modal: GlobalModalState
  openModal: (date: string, fields: MissingField[]) => void
  closeModal: () => void
  nextField: () => void
  setMini: (isMini: boolean) => void
  setSaving: (saving: boolean) => void
  setSaveSuccess: (success: boolean) => void
}

const GlobalModalContext = createContext<GlobalModalContextType | undefined>(undefined)

export function GlobalModalProvider({ children }: { children: React.ReactNode }) {
  const [modal, setModal] = useState<GlobalModalState>({
    isOpen: false,
    isMini: false,
    currentDate: "",
    missingFields: [],
    currentFieldIndex: 0,
    isSaving: false,
    saveSuccess: false,
  })

  useEffect(() => {
    if (modal.isMini && modal.isSaving === false && modal.saveSuccess === true) {
      const timer = setTimeout(() => {
        if (modal.currentFieldIndex < modal.missingFields.length - 1) {
          setModal((prev) => ({
            ...prev,
            currentFieldIndex: prev.currentFieldIndex + 1,
            isMini: false,
            saveSuccess: false,
          }))
        } else {
          setModal((prev) => ({
            ...prev,
            isOpen: false,
            isMini: false,
            saveSuccess: false,
          }))
        }
      }, 1000)
      return () => clearTimeout(timer)
    }
  }, [modal.isMini, modal.isSaving, modal.saveSuccess, modal.currentFieldIndex, modal.missingFields.length])

  return (
    <GlobalModalContext.Provider
      value={{
        modal,
        openModal: (date, fields) =>
          setModal((prev) => ({
            ...prev,
            isOpen: true,
            currentDate: date,
            missingFields: fields,
            currentFieldIndex: 0,
            isMini: false,
          })),
        closeModal: () =>
          setModal((prev) => ({
            ...prev,
            isOpen: false,
          })),
        nextField: () =>
          setModal((prev) => ({
            ...prev,
            currentFieldIndex: prev.currentFieldIndex + 1,
          })),
        setMini: (isMini) =>
          setModal((prev) => ({
            ...prev,
            isMini,
          })),
        setSaving: (saving) =>
          setModal((prev) => ({
            ...prev,
            isSaving: saving,
          })),
        setSaveSuccess: (success) =>
          setModal((prev) => ({
            ...prev,
            saveSuccess: success,
          })),
      }}
    >
      {children}
    </GlobalModalContext.Provider>
  )
}

export function useGlobalModal() {
  const context = useContext(GlobalModalContext)
  if (!context) {
    throw new Error("useGlobalModal must be used within GlobalModalProvider")
  }
  return context
}
