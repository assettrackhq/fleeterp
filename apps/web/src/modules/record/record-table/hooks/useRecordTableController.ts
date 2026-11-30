import { useContext } from 'react';
import { RecordTableContext } from '../tableContext';

export const useRecordTableController = () => {
  const controller = useContext(RecordTableContext);

  if (controller === null) {
    throw new Error('Record table cells must render inside RecordTable');
  }

  return controller;
};
