import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RoleWisePermissionModalComponent } from './role-wise-permission-modal.component';

describe('RoleWisePermissionModalComponent', () => {
  let component: RoleWisePermissionModalComponent;
  let fixture: ComponentFixture<RoleWisePermissionModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RoleWisePermissionModalComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RoleWisePermissionModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
