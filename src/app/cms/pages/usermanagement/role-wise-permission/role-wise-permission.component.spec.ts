import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RoleWisePermissionComponent } from './role-wise-permission.component';

describe('RoleWisePermissionComponent', () => {
  let component: RoleWisePermissionComponent;
  let fixture: ComponentFixture<RoleWisePermissionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RoleWisePermissionComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RoleWisePermissionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
